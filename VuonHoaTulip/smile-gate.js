const gate=document.querySelector('#smileGate');
const intro=document.querySelector('#intro');
const video=document.querySelector('#smileVideo');
const cameraWindow=document.querySelector('#cameraWindow');
const status=document.querySelector('#cameraStatus');
const progress=document.querySelector('#smileProgress');
const startButton=document.querySelector('#cameraBtn');
const manual=document.querySelector('#manualOpen');
let stream=null,detector=null,frame=0,attempt=0,unlocking=false,active=false,holdStart=0,lastFrame=0,lastVideo=-1;
function message(value){if(status.textContent!==value)status.textContent=value}
function resetProgress(){holdStart=0;progress.style.width='0%'}
function release(){
  attempt++;active=false;cancelAnimationFrame(frame);frame=0;
  if(stream){stream.getTracks().forEach(track=>track.stop());stream=null}
  video.pause();video.srcObject=null;cameraWindow.classList.remove('active');
  if(detector){try{detector.close()}catch{}detector=null}
  resetProgress();
}
function unlock(bySmile){
  if(unlocking)return;
  unlocking=true;release();startButton.disabled=true;manual.disabled=true;
  message(bySmile?'Mở khóa thành công!':'Đang mở quà…');
  progress.style.width='100%';
  setTimeout(()=>{
    gate.inert=true;gate.classList.add('unlocked');
    intro.inert=false;document.querySelector('#unwrap').focus({preventScroll:true});
  },matchMedia('(prefers-reduced-motion: reduce)').matches?0:520);
}
function fail(text){release();message(text);startButton.disabled=false;startButton.textContent='Thử lại camera'}
function scan(now){
  if(!active||unlocking)return;
  frame=requestAnimationFrame(scan);
  if(!detector||video.readyState<2||video.currentTime===lastVideo||now-lastFrame<90)return;
  lastFrame=now;lastVideo=video.currentTime;
  try {
    const result=detector.detectForVideo(video,now);
    const scores=result.faceBlendshapes?.[0]?.categories;
    if(!scores){resetProgress();message('Đưa khuôn mặt vào khung camera.');return}
    const left=scores.find(x=>x.categoryName==='mouthSmileLeft')?.score??0;
    const right=scores.find(x=>x.categoryName==='mouthSmileRight')?.score??0;
    const isSmile=(left+right)/2>=.42&&Math.min(left,right)>=.25;
    if(isSmile){
      if(!holdStart)holdStart=now;
      const elapsed=now-holdStart;
      message('Giữ nụ cười một chút nha…');
      progress.style.width=Math.min(100,elapsed/20)+'%';
      if(elapsed>=2000)unlock(true);
    }else{
      resetProgress();message('Hãy cười để mở khóa.');
    }
  } catch(err){fail('Không nhận diện được trên thiết bị này. Bạn có thể mở thủ công.')}
}
async function start(){
  if(unlocking||startButton.disabled)return;
  if(!navigator.mediaDevices?.getUserMedia){fail('Trình duyệt không hỗ trợ camera. Bạn có thể mở thủ công.');return}
  const id=++attempt;startButton.disabled=true;startButton.textContent='Đang bật camera…';message('Cho phép dùng camera để mở khóa.');
  try{
    const local=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:480},height:{ideal:480}},audio:false});
    if(id!==attempt||unlocking){local.getTracks().forEach(track=>track.stop());return}
    stream=local;video.srcObject=stream;await video.play();
    if(id!==attempt||unlocking)return;
    cameraWindow.classList.add('active');message('Đang chuẩn bị nhận diện trên thiết bị…');
    const {FaceLandmarker,FilesetResolver}=await import('./smile/vision_bundle.mjs');
    if(id!==attempt||unlocking)return;
    const files=await FilesetResolver.forVisionTasks(new URL('./smile/wasm',location.href).href);
    if(id!==attempt||unlocking)return;
    const localDetector=await FaceLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:new URL('./smile/face_landmarker.task',location.href).href,delegate:'CPU'},
      runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true,outputFacialTransformationMatrixes:false,
      minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,minTrackingConfidence:.5
    });
    if(id!==attempt||unlocking){localDetector.close();return}
    detector=localDetector;lastVideo=-1;lastFrame=0;active=true;message('Hãy cười để mở khóa.');startButton.textContent='Đang quét nụ cười…';frame=requestAnimationFrame(scan);
  }catch(err){
    if(id!==attempt||unlocking)return;
    fail(err.name==='NotAllowedError'?'Camera chưa được cấp quyền. Bạn có thể mở thủ công.':'Camera hoặc nhận diện chưa sẵn sàng. Bạn có thể mở thủ công.');
  }
}
startButton.addEventListener('click',start);
manual.addEventListener('click',()=>unlock(false));
window.addEventListener('pagehide',release);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!unlocking&&(stream||startButton.disabled))fail('Camera đã tạm dừng. Bật lại nếu muốn.')});
