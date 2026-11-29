const brandingStyles=document.createElement('link');brandingStyles.rel='stylesheet';brandingStyles.href='branding.css';document.head.append(brandingStyles);
document.querySelector('.aside-bottom small').textContent='VERSION 0.3.1';
document.querySelector('#settingsView .settings-card p').textContent='敖丙桌面 0.3.1 · Windows 版';
const homeAuthor=document.createElement('p');homeAuthor.className='home-author';homeAuthor.textContent='作者：Rios敖丙　·　微信：liao542008';document.querySelector('header > div').append(homeAuthor);
document.getElementById('copyWechat').onclick=async()=>{try{await navigator.clipboard.writeText('liao542008');toast('微信号已复制：liao542008');}catch{toast('联系微信：liao542008');}};
document.querySelectorAll('[data-sponsor]').forEach(button=>button.onclick=()=>{const image=document.getElementById('largeSponsor');image.src=button.dataset.sponsor;image.alt=button.dataset.label;document.getElementById('sponsorDialog').showModal();});
document.getElementById('closeSponsor').onclick=()=>document.getElementById('sponsorDialog').close();
