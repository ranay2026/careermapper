(function(){try{var a=JSON.parse(localStorage.getItem('cm.profiles')||'[]').filter(function(p){return !p.sample});if(!a.length)return;
var n=a.length;document.querySelector('.eyebrow').textContent='Welcome back';
document.querySelector('.hero h1').innerHTML='Pick up where you <em>left off</em>.';
document.querySelector('.lead').textContent='Your '+(n===1?'profile is':n+' profiles are')+' saved in this browser. Open one to see your record, skills map and paths.';
var c=document.querySelector('.ctas');c.innerHTML='<a class="btn big" href="app.html#/picker">Open my profiles</a><a class="btn ghost big" href="app.html#/picker">Start a new profile</a>';
}catch(e){}})();
