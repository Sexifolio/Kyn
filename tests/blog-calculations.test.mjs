import test from 'node:test';import assert from 'node:assert/strict';import {calculate} from '../blog/assets/calculations.mjs';
test("petites-depenses",()=>assert.deepEqual(calculate("petites-depenses",{"montant":1500,"jours":22}),[33000,396000]));
test("budget-mensuel",()=>assert.deepEqual(calculate("budget-mensuel",{"revenu":100000,"essentiel":70000,"autres":20000,"epargne":5000}),[10000,5000]));
test("objectif-epargne",()=>assert.deepEqual(calculate("objectif-epargne",{"objectif":60000,"acquis":12000,"mois":12}),[48000,4000]));
test("benefice-mensuel",()=>assert.deepEqual(calculate("benefice-mensuel",{"prix":5000,"cout":3000,"quantite":100,"fixes":100000}),[500000,100000]));
test("cout-de-revient",()=>assert.deepEqual(calculate("cout-de-revient",{"matieres":30000,"emballage":5000,"autres":5000,"unites":45}),[40000,888.8888888888889]));
test("prix-de-vente",()=>assert.deepEqual(calculate("prix-de-vente",{"cout":3000,"marge":25}),[4000,1000]));
test("seuil-rentabilite",()=>assert.deepEqual(calculate("seuil-rentabilite",{"prix":5000,"cout":3000,"fixes":120000}),[60,300000]));
test('invalid denominators',()=>{assert.deepEqual(calculate('seuil-rentabilite',{prix:2,cout:2,fixes:100}),[null,null]);assert.equal(calculate('cout-de-revient',{matieres:3,emballage:1,autres:1,unites:0})[1],null);assert.equal(calculate('objectif-epargne',{objectif:10,acquis:12,mois:2})[0],0);assert.deepEqual(calculate('prix-de-vente',{cout:10,marge:100}),[null,null])});
