#!/bin/sh
# Confere a configuração, atualiza o banco e sobe o servidor.
set -e
node server/preflight.js
node db/migrate.js
node db/seed.js --if-empty
# Um lote com problema não pode tirar a loja do ar.
node db/import-lotes.js || echo 'Lotes de produtos não cadastrados; a loja segue normal.'
exec node server/index.js
