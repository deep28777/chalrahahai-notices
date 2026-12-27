import test from 'node:test';
import assert from 'node:assert/strict';
import {parse} from './parse.mjs';
test('only official PIB URLs map to the intended topics',()=>{
 const item=t=>'<item><title>'+t+'</title><link>https://pib.gov.in/PressReleaseIframePage.aspx?PRID=1234567</link></item>';
 assert.deepEqual(parse('pib',['GST Portal','Income Tax e-filing','myAadhaar','MCA21','GST revenue'].map(item).join('')).map(x=>x.portal),['gst','incometax','myaadhaar','mca']);
 assert.throws(()=>parse('pib',item('GST Portal').replace('pib.gov.in','fake.example')));
});
test('NTA scope excludes unrelated exams',()=>{
 const item=t=>'<tr><content>'+t+'</content><a href="/Download/Notice/Notice_20261224183448.pdf">PDF</a></tr>';
 assert.deepEqual(parse('nta',item('NEET UG')+item('JEE (Main)')+item('NEET PG')).map(x=>x.portal),['neet','jeemain']);
});
