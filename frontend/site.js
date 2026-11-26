// Public mobile navigation: use delegated events so this works on both
// static pages and headers generated later by appShell().
window.togglePublicMenu = function(button) {
  const header = button && button.closest ? button.closest('.topbar') : document.querySelector('.topbar');
  if (!header) return;
  const menu = header.querySelector('.nav-links');
  if (!menu) return;
  const opened = menu.classList.toggle('mobile-open');
  if (button && button.setAttribute) {
    button.setAttribute('aria-expanded', String(opened));
    button.setAttribute('aria-label', opened ? 'Close navigation' : 'Open navigation');
  }
};

// The original button had no click handler on the four static public pages.
// Delegation also supports any header inserted after this script loads.
document.addEventListener('click', function(event) {
  const button = event.target.closest('.topbar .mobile-menu');
  if (button) {
    event.preventDefault();
    window.togglePublicMenu(button);
    return;
  }
  if (event.target.closest('.topbar .nav-links a')) {
    const header = event.target.closest('.topbar');
    const menu = header && header.querySelector('.nav-links');
    const toggle = header && header.querySelector('.mobile-menu');
    if (menu) menu.classList.remove('mobile-open');
    if (toggle) { toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open navigation'); }
    return;
  }
  document.querySelectorAll('.topbar .nav-links.mobile-open').forEach(function(menu) {
    menu.classList.remove('mobile-open');
    const toggle = menu.closest('.topbar')?.querySelector('.mobile-menu');
    if (toggle) { toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open navigation'); }
  });
});

document.addEventListener('keydown', function(event) {
  if (event.key !== 'Escape') return;
  document.querySelectorAll('.topbar .nav-links.mobile-open').forEach(function(menu) {
    menu.classList.remove('mobile-open');
    const toggle = menu.closest('.topbar')?.querySelector('.mobile-menu');
    if (toggle) { toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open navigation'); }
  });
});
const A='assets/images/';
function brand(){return `<a class="brand" href="index.html"><img src="${A}retinacare-eye-logo.jpg" alt="RetinaCare digital eye logo"><span>Retina<span>Care</span></span></a>`}

function header(active=''){return `<header class="topbar"><div class="container nav-wrap">${brand()}<nav class="nav-links" id="publicNavLinks"><a class="${active==='home'?'active':''}" href="index.html">Home</a><a class="${active==='about'?'active':''}" href="about.html">About</a><a class="${active==='features'?'active':''}" href="features.html">Features</a><a href="contact.html">Contact</a></nav><div class="nav-actions" id="publicNavActions"></div><button class="mobile-menu" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="publicNavLinks" >☰</button></div></header>`}
function sidebar(active='dashboard'){const links=[['dashboard','▦','Dashboard','dashboard.html'],['upload','＋','New Analysis','upload.html'],['history','◷','History','history.html'],['profile','♙','Profile','profile.html'],['contact','✉','Contact','contact.html']];return `<aside class="sidebar">${brand()}<div class="side-label">Workspace</div><nav class="side-nav">${links.map(([id,ico,label,url])=>`<a class="${active===id?'active':''}" href="${url}"><span class="nav-ico">${ico}</span>${label}</a>`).join('')}</nav><div class="side-bottom side-nav"><a href="#" onclick="logout()"><span class="nav-ico">↪</span>Logout</a></div></aside>`}
function topbar(){let u=JSON.parse(sessionStorage.getItem('retinacareUser')||'null');return `<div class="app-top"><input class="search" placeholder="⌕  Search your workspace" aria-label="Search"><div class="user-chip"><span>Welcome</span><span class="avatar">${(u?.name||'RC').split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()}</span></div></div>`}
function appShell(active,content){const u=JSON.parse(sessionStorage.getItem('retinacareUser')||'null');const initials=(u?.name||'RC').split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase();document.body.innerHTML=header()+`<div class="app-layout"><div class="mobile-app-bar"><button class="sidebar-toggle" type="button" aria-label="Open dashboard menu" aria-expanded="false">☰ <span>Menu</span></button><div class="user-chip"><span>Welcome</span><span class="avatar">${initials}</span></div></div><button class="sidebar-backdrop" type="button" aria-label="Close dashboard menu" tabindex="-1"></button>${sidebar(active)}<main class="app-main">${topbar()}${content}</main></div>`;}
function logout(){sessionStorage.removeItem('retinacareUser');location.href='index.html'}
function requireUser(){let u=sessionStorage.getItem('retinacareUser');if(!u){location.href='login.html';return null}try{return JSON.parse(u)}catch{return null}}


// Keep public navigation in sync with the current signed-in session.
function updatePublicNavigation(){
  const actions=document.querySelector('.nav-actions');
  if(!actions) return;
  let user=null;
  try{ user=JSON.parse(sessionStorage.getItem('retinacareUser')||'null'); }catch{ user=null; }
  if(user){
    actions.innerHTML='<a class="btn btn-outline" href="dashboard.html">Dashboard</a><a class="btn btn-primary" href="index.html" id="publicLogout">Logout</a>';
    document.getElementById('publicLogout')?.addEventListener('click',()=>{sessionStorage.removeItem('retinacareUser');});
  }else{
    actions.innerHTML='<a class="btn btn-outline" href="login.html">Login</a><a class="btn btn-primary" href="register.html">Register</a>';
  }
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',updatePublicNavigation);}else{updatePublicNavigation();}


// Mobile dashboard sidebar drawer. Desktop sidebar layout remains unchanged.
document.addEventListener('click', function(event){
  const toggle = event.target.closest('.sidebar-toggle');
  const backdrop = event.target.closest('.sidebar-backdrop');
  if (toggle) {
    const layout = toggle.closest('.app-layout');
    const sidebar = layout && layout.querySelector('.sidebar');
    const opened = sidebar && sidebar.classList.toggle('sidebar-open');
    layout?.classList.toggle('sidebar-visible', !!opened);
    toggle.setAttribute('aria-expanded', String(!!opened));
    toggle.setAttribute('aria-label', opened ? 'Close dashboard menu' : 'Open dashboard menu');
    return;
  }
  if (backdrop || event.target.closest('.sidebar .side-nav a')) {
    document.querySelectorAll('.app-layout.sidebar-visible').forEach(layout => {
      layout.classList.remove('sidebar-visible');
      layout.querySelector('.sidebar')?.classList.remove('sidebar-open');
      const btn = layout.querySelector('.sidebar-toggle');
      if (btn) { btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-label','Open dashboard menu'); }
    });
  }
});
document.addEventListener('keydown', function(event){
  if (event.key !== 'Escape') return;
  document.querySelectorAll('.app-layout.sidebar-visible').forEach(layout => {
    layout.classList.remove('sidebar-visible');
    layout.querySelector('.sidebar')?.classList.remove('sidebar-open');
    const btn = layout.querySelector('.sidebar-toggle');
    if (btn) { btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-label','Open dashboard menu'); }
  });
});
