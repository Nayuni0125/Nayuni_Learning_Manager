'use strict';
/** An image is settled when its browser load/error state is complete. Broken images
 * (complete=true, naturalWidth=0) must not block layout reflow indefinitely. */
function areImagesSettled(images){
  if(!Array.isArray(images))throw new TypeError('images must be an array');
  return images.every(image=>image && image.complete===true);
}
if(typeof module!=='undefined'&&module.exports)module.exports={areImagesSettled};
if(typeof window!=='undefined')window.NayuniPaginationImageState={areImagesSettled};