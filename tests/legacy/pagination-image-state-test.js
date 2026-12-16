'use strict';
const assert=require('assert');const {areImagesSettled}=require('../../js/pagination-image-state');
assert.equal(areImagesSettled([]),true);
assert.equal(areImagesSettled([{complete:true,naturalWidth:200}]),true);
assert.equal(areImagesSettled([{complete:true,naturalWidth:0}]),true,'failed but completed image should not block reflow');
assert.equal(areImagesSettled([{complete:false,naturalWidth:0}]),false);
assert.throws(()=>areImagesSettled(null));
console.log('pagination image settlement tests passed');