import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promptDuvidas } from '../js/regras/promptDuvidas.js';

test('agrupa por cadeira e assunto e numera na ordem', () => {
  const t = promptDuvidas([
    { id: 'D-1', pergunta: 'O que é PFK-1?', cadeira: 'Bioquímica 1M', assunto: 'Glicólise' },
    { id: 'D-2', pergunta: 'Função do osteoclasto?', tentativa: 'reabsorve osso', cadeira: 'Histologia 1M', assunto: 'Tecido ósseo' },
    { id: 'D-3', pergunta: 'Regulação da hexocinase?', cadeira: 'Bioquímica 1M', assunto: 'Glicólise' },
  ]);
  assert.match(t, /3 dúvida\(s\)/);
  assert.match(t, /### Bioquímica 1M › Glicólise\n1\. \[D-1\][^\n]*\n2\. \[D-3\]/);
  assert.match(t, /3\. \[D-2\] Função do osteoclasto\?\n   Minha tentativa \(sem consultar\): reabsorve osso/);
  assert.match(t, /ENAMED/);
  assert.match(t, /PubMed/);
});
