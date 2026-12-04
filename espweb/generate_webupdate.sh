#!/bin/sh

rm -rf web
yarn build

cd web
mv page.*.css page.css
mv page.*.js page.js
gzip -k -9 page.css page.html page.js
ar q webui.ar *
