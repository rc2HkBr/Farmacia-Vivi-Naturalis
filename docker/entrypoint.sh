#!/bin/sh
# Confere a configuração, atualiza o banco e sobe o servidor.
set -e
node server/preflight.js
node db/migrate.js
node db/seed.js --if-empty
exec node server/index.js
