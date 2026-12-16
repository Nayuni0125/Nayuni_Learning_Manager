'use strict';
/** Evaluates DOM geometry snapshots captured by the renderer. */
function checkColumnSnapshot(snapshot, tolerancePx=1){
  if(!snapshot||!Number.isFinite(snapshot.availableHeight)||!Array.isArray(snapshot.questions))throw new TypeError('invalid column snapshot');
  const total=snapshot.questions.reduce((sum,q)=>sum+(Number(q.height)||0)+(Number(q.marginBottom)||0),0);
  const issues=[];
  if(snapshot.questions.some(q=>!Number.isFinite(q.height)||q.height<0))issues.push('invalid-question-height');
  if(total>snapshot.availableHeight+tolerancePx)issues.push('column-overflow');
  return {total,availableHeight:snapshot.availableHeight,overflow:Math.max(0,total-snapshot.availableHeight),issues};
}
if(typeof module!=='undefined'&&module.exports)module.exports={checkColumnSnapshot};