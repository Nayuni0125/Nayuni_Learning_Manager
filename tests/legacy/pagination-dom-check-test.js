'use strict';const assert=require('assert');const {checkColumnSnapshot}=require('../../js/pagination-dom-check');
assert.equal(checkColumnSnapshot({availableHeight:100,questions:[{height:40,marginBottom:5},{height:50}]}).issues.length,0);
const over=checkColumnSnapshot({availableHeight:100,questions:[{height:70,marginBottom:5},{height:40}]});assert(over.issues.includes('column-overflow'));assert.equal(over.overflow,15);
assert.throws(()=>checkColumnSnapshot(null));console.log('pagination DOM geometry check tests passed');