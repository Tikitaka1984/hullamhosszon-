#!/bin/sh
# Ideiglenes helyi PostgreSQL a tesztekhez (nem root felhasználóval futtatandó)
set -e
B=/usr/lib/postgresql/16/bin
D=/tmp/ehpg
$B/initdb -D $D -U postgres -E UTF8 --locale=C.UTF-8 >/dev/null
$B/pg_ctl -D $D -o "-p 5499 -k /tmp" -l $D.log start >/dev/null
sleep 2
psql -q -h /tmp -p 5499 -U postgres -c "create database eh" -c "create role anon" -c "create role authenticated"
