// pdf.js 워커 경로 지정.
// 예전(1.15.x)에는 1.4MB 짜리 워커를 base64 문자열로 index.html 에 넣고 매 실행마다 Blob 으로 풀어 썼습니다.
// 이제는 vendor/pdf.worker.min.js 파일을 직접 가리킵니다. (워커 로딩에 실패하면 pdf.js 가 자동으로 일반 모드로 동작)
(function(){
  try{
    pdfjsLib.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.js',document.baseURI).href;
  }catch(error){
    console.error('pdf.js 워커 경로 설정 실패:',error);
  }
})();