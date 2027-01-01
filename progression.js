/* 等級／經驗表：由 resource/characterexppoint.bin 解碼（頭 60 級） */
(function(){
 'use strict';
 var TABLE=[24, 68, 121, 185, 279, 370, 503, 626, 802, 1005, 1237, 1507, 1826, 2273, 2725, 3345, 3978, 4833, 5843, 7031, 8428, 10068, 11990, 14239, 17136, 20239, 24196, 28452, 33835, 40130, 47484, 56063, 66062, 78496, 92137, 108996, 127524, 150296, 176812, 2133190, 2569640, 3090960, 3713080, 4454900, 5373850, 6431690, 7737230, 9240640, 11089890, 13058290, 15359170, 18046860, 21184380, 24965960, 29250640, 34400280, 40236360, 47232680, 55395030, 64327410];
 var prog={
  table:TABLE,
  info:function(xp){
   xp=Math.max(0,Math.floor(Number(xp)||0));
   var lv=1,rem=xp;
   while(lv<TABLE.length&&rem>=TABLE[lv-1]){rem-=TABLE[lv-1];lv++;}
   var need=TABLE[lv-1]||0;
   return {level:lv,into:rem,need:need,progress:need?Math.min(1,rem/need):1};
  }
 };
 window.MProg=prog;
})();
