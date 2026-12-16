'use strict';
const fs=require('fs');
const html=require('../helpers/read-index').readIndex();
const block=html.match(/<script id="answer-measured-reflow-v1531">([\s\S]*?)<\/script>/)?.[1];
if(!block)throw new Error('answer reflow block missing');
if(!block.includes('colRect.height-verticalInsets'))throw new Error('capacity must exclude column padding and borders');
if(!block.includes("'paddingTop','paddingBottom','borderTopWidth','borderBottomWidth'"))throw new Error('vertical insets subtraction incomplete');
console.log('Answer reflow usable content-height audit passed (static; no GUI proof).');