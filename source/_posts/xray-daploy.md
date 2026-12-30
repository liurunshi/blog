---
title: "Nginx Stream + Xray 共用 443 端口搭建指南"
description: "利用 Nginx 的 stream SNI 分流功能与 Xray 结合，实现站点伪装与多服务共用 443 端口。"
categories: [Network]
tags: [nginx, xray, linux]
date: 2024-08-17 09:32:32
cover: /images/covers/xray-deploy.svg
banner: /images/covers/xray-deploy.svg
---

> 利用 Nginx 的 `stream` 分流功能 + Xray，实现站点伪装以及共用 443 端口。

> **背景说明**：HTTPS 默认走 443 端口。如果直接让 Xray 独占 443，服务器上其他网站就不得不带端口（`domain:port`）访问。通过 Nginx `stream` 模块的 SNI 预读分流，可以让多个域名优雅地共用 443 端口。

## 安装 Nginx

```bash
apt -y update
apt -y install curl git nginx libnginx-mod-stream
```

## 安装 Xray

```bash
bash <(curl -L https://raw.githubusercontent.com/XTLS/Xray-install/main/install-release.sh)
```

安装完成后，相关文件遵循 Linux FHS 目录结构：

```text
installed: /etc/systemd/system/xray.service
installed: /etc/systemd/system/xray@.service
installed: /usr/local/bin/xray
installed: /usr/local/etc/xray/*.json
installed: /usr/local/share/xray/geoip.dat
installed: /usr/local/share/xray/geosite.dat
installed: /var/log/xray/access.log
installed: /var/log/xray/error.log
```

## 配置 Nginx Stream 分流

编辑 `/etc/nginx/nginx.conf`，在 `http` 块外部加入 `stream` 配置。

> 由于 `stream` 块已经监听了 443 端口，其他 `server` 块不能再直接监听 443；需要 443 的站点应在 `stream` 中添加对应的 `upstream` 进行内部分流。

下方示例将 `blue.liurunshi.work` 转发到 `127.0.0.1:8001`（Xray 监听端口），将 `web.liurunshi.work` 转发到 `127.0.0.1:8002`（普通 HTTPS 站点）。

```nginx
stream {
    map $ssl_preread_server_name $upstream {
        blue.liurunshi.work xtls;
        web.liurunshi.work  web;
    }

    log_format stream '$remote_addr [$time_local] [$ssl_preread_server_name] [$upstream] $status $bytes_sent $bytes_received $session_time';
    access_log /var/log/nginx/stream.log stream;

    upstream xtls {
        server 127.0.0.1:8001;
    }
    upstream web {
        server 127.0.0.1:8002;
    }

    server {
        listen 443      reuseport;
        listen [::]:443 reuseport;
        proxy_pass      $upstream;
        ssl_preread     on;
    }
}
```

## 配置回落伪装站点

VLESS 需要一个回落站点用于伪装，可以先在 Nginx 中准备一个静态页面：

```bash
cd /var/www/html
git clone https://github.com/tusenpo/FlappyFrog.git flappyfrog
```

新建 `/etc/nginx/conf.d/fallback.conf`：

```nginx
server {
    listen 80;
    server_name blue.liurunshi.work;
    if ($host = blue.liurunshi.work) {
        return 301 https://$host$request_uri;
    }
    return 404;
}

server {
    listen 127.0.0.1:8000;
    server_name blue.liurunshi.work;

    access_log /var/log/nginx/blue.liurunshi.work.log;

    index index.html;
    root /var/www/html/flappyfrog;
}
```

回落站点无需单独配置 SSL，VLESS 回落流量会自动沿用外层 TLS。这里的 `8000` 端口会在下面的 Xray 配置中引用。

## 调整证书权限

如果 Xray 以 `nobody` 用户运行，请确保证书可读（若以 `root` 运行可跳过）：

```bash
chown nobody:nogroup /usr/local/etc/xray/cert/cert.crt
chown nobody:nogroup /usr/local/etc/xray/cert/cert.key
```

## 配置 Xray 规则

先生成一个 UUID：

```bash
cat /proc/sys/kernel/random/uuid
```

编辑 `/usr/local/etc/xray/config.json`：

```json
{
  "log": {
    "loglevel": "warning"
  },
  "inbounds": [
    {
      "listen": "127.0.0.1",
      "port": 8001,
      "protocol": "vless",
      "settings": {
        "clients": [
          {
            "id": "9fac12d0-60e0-4b0a-9bcc-c0fef59efe41",
            "flow": "xtls-rprx-direct",
            "level": 0
          }
        ],
        "decryption": "none",
        "fallbacks": [
          {
            "dest": "8000"
          }
        ]
      },
      "streamSettings": {
        "network": "tcp",
        "security": "xtls",
        "xtlsSettings": {
          "alpn": ["http/1.1"],
          "certificates": [
            {
              "certificateFile": "/usr/local/etc/xray/cert/cert.crt",
              "keyFile": "/usr/local/etc/xray/cert/cert.key"
            }
          ]
        }
      }
    }
  ],
  "outbounds": [
    {
      "protocol": "freedom"
    }
  ]
}
```

启动并设置开机自启：

```bash
systemctl enable nginx xray
systemctl restart nginx xray
```

## 共用 443 的普通 HTTPS 站点配置

前面预留的 `8002` 端口对应 `web.liurunshi.work`，示例 Nginx 配置如下：

```nginx
server {
    listen 80;
    server_name web.liurunshi.work;
    if ($host = web.liurunshi.work) {
        return 301 https://$host$request_uri;
    }
    return 404;
}

server {
    listen 8002 ssl http2;
    server_name web.liurunshi.work;

    access_log /var/log/nginx/web.liurunshi.work.log;

    ssl_certificate       /usr/ssl/web.liurunshi.work/cert.crt;
    ssl_certificate_key   /usr/ssl/web.liurunshi.work/cert.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE:ECDH:AES:HIGH:!NULL:!aNULL:!MD5:!ADH:!RC4:!DH:!DHE;
    ssl_prefer_server_ciphers on;

    index index.html;
    root /var/www/html/web-resume;
}
```
