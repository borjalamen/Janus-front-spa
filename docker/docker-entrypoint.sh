#!/usr/bin/env sh
set -eu

envsubst '${base_service_domain}' < /opt/app-root/etc/nginx-default.conf.tmpl > /opt/app-root/etc/nginx.d/default.conf

exec "$@"
