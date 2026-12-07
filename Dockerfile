FROM registry.access.redhat.com/ubi9/nginx-120:1-1796263085

USER root

# La base trae keepalive_timeout 65 en http y security.conf lo define también; nginx no admite duplicados
RUN sed -i '/^[[:space:]]*keepalive_timeout/d' /etc/nginx/nginx.conf \
    && ln -fs /usr/share/zoneinfo/Europe/Madrid /etc/localtime \
    && echo "Europe/Madrid" > /etc/timezone

# nginx de la imagen base incluye /opt/app-root/etc/nginx.d/*.conf (no /etc/nginx/conf.d)
COPY docker/security.conf /opt/app-root/etc/nginx.d/security.conf
COPY docker/nginx-default.conf.tmpl /opt/app-root/etc/nginx-default.conf.tmpl

COPY docker/docker-entrypoint.sh /

COPY dist/demo /usr/share/nginx/html/demo

RUN chmod +x /docker-entrypoint.sh

USER 1001
EXPOSE 1080

ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
