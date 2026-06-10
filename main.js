//  DATA
const ROLE_LABELS={admin:'Administrator',super:'Superuser / Moderator',manager:'Manager / Team Leader',employee:'Employee / Staff',support:'Support / IT Support',guest:'Guest / External',hr:'HR / Admin Assistant'};
const ROLE_COLORS={admin:'role-color-admin',super:'role-color-super',manager:'role-color-manager',employee:'role-color-employee',support:'role-color-support',guest:'role-color-guest',hr:'role-color-hr'};
const ROLE_EMOJI={admin:'👑',super:'⚡',manager:'📋',employee:'👨‍💻',support:'🛠️',guest:'🌐',hr:'📂'};

let db={
  users:[
    {id:1,username:'admin',password:'Admin@123',pin:'1234',name:'Alex Rivera',email:'alex@company.com',role:'admin',bio:'Company Administrator.',avatar:null},
    {id:2,username:'mod1',password:'Mod@123',pin:'2345',name:'Sam Chen',email:'sam@company.com',role:'super',bio:'Platform Moderator.',avatar:null},
    {id:3,username:'mgr1',password:'Mgr@123',pin:'3456',name:'Jordan Lee',email:'jordan@company.com',role:'manager',bio:'Team Lead, Product.',avatar:null},
    {id:4,username:'emp1',password:'Emp@123',pin:'4567',name:'Maya Patel',email:'maya@company.com',role:'employee',bio:'Frontend Developer.',avatar:null},
    {id:5,username:'support1',password:'Sup@123',pin:'5678',name:'Chris Kim',email:'chris@company.com',role:'support',bio:'IT Support Specialist.',avatar:null},
    {id:6,username:'hr1',password:'Hr@123',pin:'6789',name:'Dana Torres',email:'dana@company.com',role:'hr',bio:'HR & Admin Assistant.',avatar:null},
  ],
  groups:[],
  messages:{},
  tickets:[],
  ticketMessages:{},
  nextId:100,
};

let currentUser=null,activeGroupId=null,activeTicketId=null;
let notifications=[];
let mediaRecorder=null,audioChunks=[],recordingTimer=null,recordingSeconds=0;
let pendingVoiceBlob=null,pendingImageDataUrl=null;
let changePinEmailVerified=false;

//  INIT GROUPS
function initDefaultGroups(){
  if(db.groups.length>0)return;
  db.groups=[
    {id:'g-all',name:'🌐 All Hands',description:'Company-wide channel',members:db.users.map(u=>u.id),role:null,createdBy:1,createdAt:new Date().toISOString()},
    {id:'g-admin',name:'👑 Admin Hub',description:'Administrative discussions',members:db.users.filter(u=>u.role==='admin'||u.role==='super').map(u=>u.id),role:'admin',createdBy:1,createdAt:new Date().toISOString()},
    {id:'g-managers',name:'📋 Managers',description:'Team leads and managers',members:db.users.filter(u=>u.role==='manager').map(u=>u.id),role:'manager',createdBy:1,createdAt:new Date().toISOString()},
    {id:'g-employees',name:'👨‍💻 Employee Lounge',description:'Staff channel',members:db.users.filter(u=>u.role==='employee').map(u=>u.id),role:'employee',createdBy:1,createdAt:new Date().toISOString()},
    {id:'g-support',name:'🛠️ IT Support',description:'Tech support team',members:db.users.filter(u=>u.role==='support').map(u=>u.id),role:'support',createdBy:1,createdAt:new Date().toISOString()},
    {id:'g-hr',name:'📂 HR Channel',description:'Human Resources',members:db.users.filter(u=>u.role==='hr').map(u=>u.id),role:'hr',createdBy:1,createdAt:new Date().toISOString()},
  ];
  const seeds=[
    {g:'g-all',uid:1,text:'Welcome everyone to CompanyCon! 🎉'},
    {g:'g-all',uid:3,text:'Thanks! Looking forward to collaborating here.'},
    {g:'g-all',uid:4,text:'This platform looks amazing! @Sam Chen great to be here.'},
    {g:'g-admin',uid:1,text:'Admin briefing at 3PM today.'},
    {g:'g-managers',uid:3,text:'Team standup is at 9AM daily.'},
    {g:'g-employees',uid:4,text:'Anyone up for lunch today?'},
    {g:'g-support',uid:5,text:"I'll be online for IT support requests."},
    {g:'g-hr',uid:6,text:'New benefits package info sent to all.'},
  ];
  seeds.forEach(s=>{
    if(!db.messages[s.g])db.messages[s.g]=[];
    const u=db.users.find(x=>x.id===s.uid);
    db.messages[s.g].push({id:db.nextId++,userId:s.uid,userName:u.name,text:s.text,type:'text',time:new Date(Date.now()-Math.random()*3600000).toISOString()});
  });
  db.tickets=[
    {id:'T-001',subject:'VPN not connecting',priority:'high',status:'open',category:'IT Support',createdBy:4,assignedTo:5,created:new Date(Date.now()-86400000).toISOString()},
    {id:'T-002',subject:'Payroll question for Q2',priority:'medium',status:'inprogress',category:'HR',createdBy:3,assignedTo:6,created:new Date(Date.now()-172800000).toISOString()},
    {id:'T-003',subject:'Office supplies request',priority:'low',status:'closed',category:'General',createdBy:4,assignedTo:1,created:new Date(Date.now()-259200000).toISOString()},
  ];
  db.ticketMessages['T-001']=[
    {userId:4,text:"I can't connect to VPN from home. Getting timeout error.",time:new Date(Date.now()-86400000).toISOString()},
    {userId:5,text:"Hi Maya! Can you try resetting your VPN credentials? Go to Settings > VPN > Reset.",time:new Date(Date.now()-82000000).toISOString()},
  ];
  db.ticketMessages['T-002']=[
    {userId:3,text:"Is the Q2 payroll processed yet? I haven't received mine.",time:new Date(Date.now()-172800000).toISOString()},
    {userId:6,text:"We're processing it now! Should be done by EOD today.",time:new Date(Date.now()-170000000).toISOString()},
  ];
}

//  AUTH – STRICT LOGIN
function showSignup(){document.getElementById('loginCard').style.display='none';document.getElementById('signupCard').style.display='block'}
function showLogin(){document.getElementById('signupCard').style.display='none';document.getElementById('loginCard').style.display='block'}

function doLogin(){
  const u=document.getElementById('loginUser').value.trim();
  const p=document.getElementById('loginPass').value;
  const r=document.getElementById('loginRole').value;
  const err=document.getElementById('loginError');
  if(!u||!p){showErr(err,'Please fill in all fields.');return}
  // STRICT: username AND password AND role must all match
  const user=db.users.find(x=>x.username===u && x.password===p && x.role===r);
  if(!user){showErr(err,'Invalid username, password, or role. Please check your credentials.');return}
  err.style.display='none';
  loginAs(user);
}

function doSignup(){
  const name=document.getElementById('signupName').value.trim();
  const email=document.getElementById('signupEmail').value.trim();
  const u=document.getElementById('signupUser').value.trim();
  const p=document.getElementById('signupPass').value;
  const pin=document.getElementById('signupPin').value.trim();
  const r=document.getElementById('signupRole').value;
  const err=document.getElementById('signupError');
  if(!name||!email||!u||!p||!pin){showErr(err,'Please fill in all fields.');return}
  if(p.length<6){showErr(err,'Password must be at least 6 characters.');return}
  if(!/^\d{4}$/.test(pin)){showErr(err,'PIN must be exactly 4 digits.');return}
  if(!email.includes('@')||!email.includes('.')){showErr(err,'Please enter a valid email address.');return}
  if(db.users.find(x=>x.username===u)){showErr(err,'Username already taken.');return}
  if(db.users.find(x=>x.email===email)){showErr(err,'Email already registered.');return}
  const user={id:db.nextId++,username:u,password:p,pin,name,email,role:r,bio:'',avatar:null};
  db.users.push(user);
  const allHands=db.groups.find(g=>g.id==='g-all');
  if(allHands&&!allHands.members.includes(user.id))allHands.members.push(user.id);
  const roleGroup=db.groups.find(g=>g.role===r);
  if(roleGroup&&!roleGroup.members.includes(user.id))roleGroup.members.push(user.id);
  err.style.display='none';
  showToast('Account created! Welcome, '+name+'!');
  setTimeout(()=>loginAs(user),500);
}

function showErr(el,msg){el.textContent=msg;el.style.display='block'}

function loginAs(user){
  currentUser=user;
  document.getElementById('authScreen').style.display='none';
  document.getElementById('appScreen').classList.add('active');
  updateUI();
  setView('dashboard');
  // auto-open user's role chat
  setTimeout(()=>{
    const roleGroup=db.groups.find(g=>g.role===currentUser.role&&g.members.includes(currentUser.id));
    if(roleGroup)addNotif('👋 You were added to '+roleGroup.name,'Group Chat');
    addNotif('Welcome back, '+currentUser.name+'!','System');
  },800);
}

function doLogout(){
  currentUser=null;activeGroupId=null;activeTicketId=null;
  document.getElementById('appScreen').classList.remove('active');
  document.getElementById('authScreen').style.display='flex';
  document.getElementById('loginCard').style.display='block';
  document.getElementById('signupCard').style.display='none';
  document.getElementById('loginUser').value='';
  document.getElementById('loginPass').value='';
}

//  UI
function avHtml(user){
  if(!user)return '?';
  if(user.avatar)return`<img src="${user.avatar}" alt="${user.name}">`;
  return user.name.charAt(0).toUpperCase();
}

function updateUI(){
  if(!currentUser)return;
  const u=currentUser;
  document.getElementById('topAvatar').innerHTML=avHtml(u);
  document.getElementById('topName').textContent=u.name.split(' ')[0];
  document.getElementById('sideAvatar').innerHTML=avHtml(u);
  document.getElementById('sideName').textContent=u.name;
  document.getElementById('sideRole').textContent=ROLE_LABELS[u.role]||u.role;
  const h=new Date().getHours();
  const gr=h<12?'Good morning':h<17?'Good afternoon':'Good evening';
  document.getElementById('dashGreet').textContent=gr+', '+u.name.split(' ')[0]+'! 👋';
  document.getElementById('statMembers').textContent=db.users.length;
  document.getElementById('statTickets').textContent=db.tickets.filter(t=>t.status!=='closed').length;
  document.getElementById('statChats').textContent=db.groups.length;
  document.getElementById('statRole').textContent=ROLE_EMOJI[u.role]+' '+(ROLE_LABELS[u.role]||u.role);
  renderActivityFeed();renderTeamList();renderSidebarChannels();renderProfile();renderChatList();renderTickets();renderNotifs();
}

function renderActivityFeed(){
  const feed=document.getElementById('activityFeed');
  const acts=[
    {text:currentUser.name+' signed in',time:'Just now'},
    {text:'New ticket: "'+(db.tickets[0]?.subject||'—')+'"',time:'1h ago'},
    {text:'All Hands has a new message',time:'2h ago'},
    {text:db.users.length+' team members active',time:'Today'},
  ];
  feed.innerHTML=acts.map(a=>`<div class="activity-item"><div class="activity-dot"></div><div><div class="activity-text">${a.text}</div><div class="activity-time">${a.time}</div></div></div>`).join('');
}

function renderTeamList(){
  const list=document.getElementById('teamList');
  list.innerHTML=db.users.slice(0,6).map(u=>`
    <div class="activity-item">
      <div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;flex-shrink:0;overflow:hidden;">
        ${u.avatar?`<img src="${u.avatar}" style="width:100%;height:100%;object-fit:cover">`:u.name.charAt(0)}
      </div>
      <div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:500">${u.name}</div><div style="font-size:11px;color:var(--text2)">${ROLE_LABELS[u.role]||u.role}</div></div>
      <div class="online-dot"></div>
    </div>`).join('');
}

function renderSidebarChannels(){
  const wrap=document.getElementById('sidebarChannels');
  const myGroups=db.groups.filter(g=>g.members.includes(currentUser.id));
  wrap.innerHTML=myGroups.map(g=>`
    <div class="sidebar-item ${activeGroupId===g.id?'active':''}" onclick="openGroupFromSidebar('${g.id}')">
      <span class="sicon">#</span>
      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">${g.name}</span>
    </div>`).join('');
}

function openGroupFromSidebar(gid){setView('chat');setTimeout(()=>openGroup(gid),50)}

//  VIEWS
function setView(v){
  document.querySelectorAll('.view').forEach(el=>el.classList.remove('active'));
  document.querySelectorAll('.sidebar-item').forEach(el=>el.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(el=>el.classList.remove('active'));
  document.getElementById('view-'+v)?.classList.add('active');
  document.getElementById('si-'+v)?.classList.add('active');
  const nb=document.getElementById('nav'+v.charAt(0).toUpperCase()+v.slice(1));
  if(nb)nb.classList.add('active');
  if(v==='chat')renderChatList();
  if(v==='profile')renderProfile();
  if(v==='tickets')renderTickets();
  closeNotifPanel();
}

//  CHAT
function renderChatList(){
  const container=document.getElementById('chatListItems');
  if(!container||!currentUser)return;
  const myGroups=db.groups.filter(g=>g.members.includes(currentUser.id));
  const search=(document.getElementById('chatSearchInput')?.value||'').toLowerCase();
  const filtered=search?myGroups.filter(g=>g.name.toLowerCase().includes(search)):myGroups;
  container.innerHTML=filtered.map(g=>{
    const msgs=db.messages[g.id]||[];
    const last=msgs[msgs.length-1];
    const lastText=last?(last.type==='voice'?'🎙️ Voice message':last.type==='image'?'🖼️ Image':last.text):'No messages yet';
    const lastTime=last?formatTime(last.time):'';
    return`<div class="chat-item ${activeGroupId===g.id?'active':''}" onclick="openGroup('${g.id}')">
      <div class="ci-avatar" style="background:linear-gradient(135deg,var(--accent),var(--accent2))">${g.name.charAt(0)}</div>
      <div class="ci-info"><div class="ci-name">${g.name}</div><div class="ci-last">${esc(lastText.substring(0,38))}${lastText.length>38?'...':''}</div></div>
      <div class="ci-right"><div class="ci-time">${lastTime}</div><div style="font-size:10px;color:var(--text3)">${g.members.length} members</div></div>
    </div>`;
  }).join('');
  if(!filtered.length)container.innerHTML='<div class="empty-state"><div class="es-icon">💬</div><p>No conversations found</p></div>';
}

function filterChats(){renderChatList()}

function openGroup(gid){
  activeGroupId=gid;
  setView('chat');
  renderChatList();
  renderSidebarChannels();
  const group=db.groups.find(g=>g.id===gid);
  if(!group)return;
  const area=document.getElementById('chatWindowArea');
  area.innerHTML=`
    <div class="chat-header">
      <div class="ch-avatar" style="background:linear-gradient(135deg,var(--accent),var(--accent2))">${group.name.charAt(0)}</div>
      <div class="ch-info"><div class="ch-name">${group.name}</div><div class="ch-sub">${group.description||''}</div></div>
      <div class="ch-members">${group.members.length} members</div>
    </div>
    <div class="messages-wrap" id="msgWrap">
      <div class="section-divider"><span>Today</span></div>
      ${(db.messages[gid]||[]).map(m=>renderMsg(m)).join('')}
    </div>
    <div class="rec-indicator" id="recIndicator">
      <div class="rec-dot"></div>
      <span id="recTimer">Recording 0:00 — Release to stop</span>
    </div>
    <div class="chat-input-area">
      <button class="input-action-btn" id="voiceBtn" title="Hold to record voice" onmousedown="startRecording()" onmouseup="stopRecording()" ontouchstart="startRecording(event)" ontouchend="stopRecording()">🎙️</button>
      <button class="input-action-btn" title="Send image" onclick="document.getElementById('chatImageInput').click()">🖼️</button>
      <textarea id="msgInput" placeholder="Message ${group.name}... (use @name to mention)" rows="1"
        onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendMessage()}"
        oninput="this.style.height='40px';this.style.height=Math.min(this.scrollHeight,110)+'px'"></textarea>
      <button class="send-btn" onclick="sendMessage()">➤</button>
    </div>`;
  scrollBot('msgWrap');
}

function renderMsg(m){
  const isOwn=m.userId===currentUser.id;
  const user=db.users.find(u=>u.id===m.userId);
  const avH=user?.avatar?`<img src="${user.avatar}" style="width:100%;height:100%;object-fit:cover">`:(user?.name.charAt(0)||'?');
  let content='';
  if(m.type==='voice'){
    const bars=Array.from({length:18},(_,i)=>`<div class="voice-bar" style="height:${4+Math.sin(i*0.8+m.id)*8+8}px"></div>`).join('');
    content=`<div class="msg-voice"><div class="voice-play">▶</div><div class="voice-waveform">${bars}</div><div class="voice-dur">${m.duration||'0:00'}</div></div>`;
  } else if(m.type==='image'){
    content=`<div class="msg-image"><img src="${m.imageData}" alt="image" onclick="openImageFull('${m.imageData}')"></div>`;
  } else {
    content=`<div class="msg-bubble">${highlightMentions(esc(m.text))}</div>`;
  }
  return`<div class="msg-row ${isOwn?'own':''}">
    <div class="msg-avatar" style="background:linear-gradient(135deg,var(--accent),var(--accent2))">${avH}</div>
    <div class="msg-content">
      <div class="msg-meta"><span class="msg-name">${esc(m.userName)}</span><span class="msg-time">${formatTime(m.time)}</span></div>
      ${content}
    </div>
  </div>`;
}

function highlightMentions(text){
  return text.replace(/@(\w[\w\s]*?)(?=\s|$|[,\.!?])/g,(match,name)=>{
    const found=db.users.find(u=>u.name.toLowerCase().startsWith(name.toLowerCase()));
    return found?`<span class="msg-mention">@${found.name}</span>`:match;
  });
}

function sendMessage(){
  const input=document.getElementById('msgInput');
  const text=input?.value.trim();
  if(!text||!activeGroupId)return;
  const msg={id:db.nextId++,userId:currentUser.id,userName:currentUser.name,text,type:'text',time:new Date().toISOString()};
  pushMsg(activeGroupId,msg);
  input.value='';input.style.height='40px';
  // Check mentions
  checkMentions(text,activeGroupId);
}

function pushMsg(gid,msg){
  if(!db.messages[gid])db.messages[gid]=[];
  db.messages[gid].push(msg);
  const wrap=document.getElementById('msgWrap');
  if(wrap){
    const el=document.createElement('div');
    el.innerHTML=renderMsg(msg);
    wrap.appendChild(el.firstElementChild);
    scrollBot('msgWrap');
  }
  renderChatList();renderSidebarChannels();
}

function checkMentions(text,gid){
  const group=db.groups.find(g=>g.id===gid);
  if(!group)return;
  group.members.forEach(uid=>{
    if(uid===currentUser.id)return;
    const u=db.users.find(x=>x.id===uid);
    if(u&&text.toLowerCase().includes('@'+u.name.toLowerCase().split(' ')[0].toLowerCase())){
      addNotif(`${currentUser.name} mentioned you in ${group.name}: "${text.substring(0,40)}..."`, 'Mention');
    }
  });
}

// ── CREATE GROUP
function openCreateGroupModal(){
  const c=document.getElementById('memberCheckboxes');
  c.innerHTML=db.users.map(u=>`
    <label class="check-row">
      <input type="checkbox" value="${u.id}" ${u.id===currentUser.id?'checked disabled':''}>
      <span>${u.name} <span style="color:var(--text3);font-size:11px">(${ROLE_LABELS[u.role]||u.role})</span></span>
    </label>`).join('');
  document.getElementById('newGroupName').value='';
  document.getElementById('newGroupDesc').value='';
  openModal('createGroupModal');
}

function createGroup(){
  const name=document.getElementById('newGroupName').value.trim();
  if(!name){showToast('Please enter a group name');return}
  const checks=document.querySelectorAll('#memberCheckboxes input:checked');
  const members=Array.from(checks).map(c=>parseInt(c.value));
  if(!members.includes(currentUser.id))members.push(currentUser.id);
  const group={id:'g-'+db.nextId++,name,description:document.getElementById('newGroupDesc').value.trim(),members,role:null,createdBy:currentUser.id,createdAt:new Date().toISOString()};
  db.groups.push(group);
  closeModal('createGroupModal');
  showToast('Group "'+name+'" created!');
  addNotif('You created group "'+name+'"','Group');
  updateUI();
  openGroup(group.id);
}

//  VOICE RECORDING
async function startRecording(e){
  if(e){e.preventDefault()}
  if(!activeGroupId)return;
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    audioChunks=[];recordingSeconds=0;
    mediaRecorder=new MediaRecorder(stream);
    mediaRecorder.ondataavailable=ev=>{if(ev.data.size>0)audioChunks.push(ev.data)};
    mediaRecorder.start(100);
    const btn=document.getElementById('voiceBtn');
    if(btn)btn.classList.add('recording');
    const ind=document.getElementById('recIndicator');
    if(ind)ind.classList.add('active');
    recordingTimer=setInterval(()=>{
      recordingSeconds++;
      const el=document.getElementById('recTimer');
      if(el)el.textContent=`Recording ${fmtDur(recordingSeconds)} — Release to stop`;
    },1000);
  } catch(err){
    showToast('Microphone access denied');
  }
}

function stopRecording(){
  if(!mediaRecorder||mediaRecorder.state==='inactive')return;
  clearInterval(recordingTimer);
  const dur=recordingSeconds;
  mediaRecorder.stop();
  mediaRecorder.stream.getTracks().forEach(t=>t.stop());
  const btn=document.getElementById('voiceBtn');
  if(btn)btn.classList.remove('recording');
  const ind=document.getElementById('recIndicator');
  if(ind)ind.classList.remove('active');
  mediaRecorder.onstop=()=>{
    pendingVoiceBlob=new Blob(audioChunks,{type:'audio/webm'});
    // Show confirmation modal
    document.getElementById('voiceDuration').textContent=fmtDur(dur);
    document.getElementById('confirmDur').textContent=fmtDur(dur);
    // Random waveform for preview
    const wf=document.getElementById('confirmWaveform');
    wf.innerHTML=Array.from({length:20},(_,i)=>`<div class="voice-bar" style="height:${4+Math.sin(i*0.9)*9+9}px"></div>`).join('');
    buildPinInputs('voicePinWrap','voicePin');
    document.getElementById('voicePinError').style.display='none';
    openModal('voiceConfirmModal');
  };
}

function cancelVoice(){pendingVoiceBlob=null;closeModal('voiceConfirmModal')}

function confirmSendVoice(){
  const pin=getPinValue('voicePin');
  const err=document.getElementById('voicePinError');
  if(pin!==currentUser.pin){showErr(err,'Incorrect PIN. Please try again.');return}
  err.style.display='none';
  const dur=document.getElementById('voiceDuration').textContent;
  const msg={id:db.nextId++,userId:currentUser.id,userName:currentUser.name,type:'voice',duration:dur,time:new Date().toISOString()};
  pushMsg(activeGroupId,msg);
  pendingVoiceBlob=null;
  closeModal('voiceConfirmModal');
  showToast('Voice message sent!');
}

function fmtDur(s){return`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`}

//  IMAGE SEND
function onChatImageSelected(event){
  const file=event.target.files[0];
  if(!file)return;
  if(!activeGroupId){showToast('Please open a chat first');event.target.value='';return}
  const reader=new FileReader();
  reader.onload=e=>{
    pendingImageDataUrl=e.target.result;
    document.getElementById('imgPreview').src=pendingImageDataUrl;
    buildPinInputs('imgPinWrap','imgPin');
    document.getElementById('imgPinError').style.display='none';
    openModal('imageConfirmModal');
  };
  reader.readAsDataURL(file);
  event.target.value='';
}

function confirmSendImage(){
  const pin=getPinValue('imgPin');
  const err=document.getElementById('imgPinError');
  if(pin!==currentUser.pin){showErr(err,'Incorrect PIN. Please try again.');return}
  err.style.display='none';
  const msg={id:db.nextId++,userId:currentUser.id,userName:currentUser.name,type:'image',imageData:pendingImageDataUrl,time:new Date().toISOString()};
  pushMsg(activeGroupId,msg);
  pendingImageDataUrl=null;
  closeModal('imageConfirmModal');
  showToast('Image sent!');
}

function openImageFull(src){
  const ov=document.createElement('div');
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;z-index:300;cursor:pointer';
  ov.innerHTML=`<img src="${src}" style="max-width:90vw;max-height:90vh;border-radius:12px">`;
  ov.onclick=()=>document.body.removeChild(ov);
  document.body.appendChild(ov);
}

//  PROFILE
function renderProfile(){
  if(!currentUser)return;
  const u=currentUser;
  document.getElementById('profileName').textContent=u.name;
  document.getElementById('profileEmail').textContent=u.email;
  document.getElementById('profileUsername').textContent='@'+u.username;
  const dMap={admin:'Administration',super:'Platform',manager:'Management',employee:'Engineering',support:'IT Department',guest:'External',hr:'Human Resources'};
  document.getElementById('profileDept').textContent=dMap[u.role]||'General';
  const badge=document.getElementById('profileRoleBadge');
  badge.textContent=ROLE_EMOJI[u.role]+' '+(ROLE_LABELS[u.role]||u.role);
  badge.className='profile-role-badge '+(ROLE_COLORS[u.role]||'');
  document.getElementById('bioInput').value=u.bio||'';
  document.getElementById('displayNameInput').value=u.name;
  const av=document.getElementById('profileAvatarContent');
  av.innerHTML=u.avatar?`<img src="${u.avatar}" style="width:100%;height:100%;object-fit:cover">`:u.name.charAt(0);
}

function uploadAvatar(event){
  const file=event.target.files[0];
  if(!file)return;
  const reader=new FileReader();
  reader.onload=e=>{
    currentUser.avatar=e.target.result;
    renderProfile();updateUI();
    showToast('Profile picture updated!');
  };
  reader.readAsDataURL(file);
}

function saveProfile(){
  const name=document.getElementById('displayNameInput').value.trim();
  const bio=document.getElementById('bioInput').value.trim();
  if(name)currentUser.name=name;
  currentUser.bio=bio;
  renderProfile();updateUI();
  showToast('Profile saved!');
}

// ── CHANGE PIN
function openChangePinModal(){
  changePinEmailVerified=false;
  document.getElementById('changePinEmail').value='';
  document.getElementById('changePinStep2').style.display='none';
  document.getElementById('changePinBtn').textContent='Verify Email →';
  document.getElementById('changePinError').style.display='none';
  openModal('changePinModal');
}

function handleChangePinStep(){
  if(!changePinEmailVerified){
    const email=document.getElementById('changePinEmail').value.trim();
    const err=document.getElementById('changePinError');
    if(!email){showErr(err,'Please enter your email.');return}
    if(email.toLowerCase()!==currentUser.email.toLowerCase()){showErr(err,'Email does not match your account.');return}
    changePinEmailVerified=true;
    err.style.display='none';
    document.getElementById('changePinStep2').style.display='block';
    document.getElementById('changePinBtn').textContent='Save New PIN';
    document.getElementById('newPinInput').value='';
    document.getElementById('confirmNewPin').value='';
  } else {
    const newPin=document.getElementById('newPinInput').value.trim();
    const confirmPin=document.getElementById('confirmNewPin').value.trim();
    const err=document.getElementById('changePinError');
    if(!/^\d{4}$/.test(newPin)){showErr(err,'PIN must be exactly 4 digits.');return}
    if(newPin!==confirmPin){showErr(err,'PINs do not match.');return}
    currentUser.pin=newPin;
    closeModal('changePinModal');
    showToast('PIN changed successfully!');
  }
}

//  TICKETS
function renderTickets(){
  const tbody=document.getElementById('ticketsBody');
  if(!tbody||!currentUser)return;
  const canAll=['admin','super','manager','support','hr'].includes(currentUser.role);
  const tickets=canAll?db.tickets:db.tickets.filter(t=>t.createdBy===currentUser.id||t.assignedTo===currentUser.id);
  if(!tickets.length){tbody.innerHTML=`<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--text3)">No tickets found</td></tr>`;return}
  tbody.innerHTML=tickets.map(t=>{
    const assignee=db.users.find(u=>u.id===t.assignedTo);
    return`<tr class="ticket-row" onclick="openTicket('${t.id}')">
      <td style="font-family:'Syne',sans-serif;font-weight:600;color:var(--accent)">${t.id}</td>
      <td><div style="font-weight:500">${esc(t.subject)}</div><div style="font-size:11px;color:var(--text3)">${t.category}</div></td>
      <td><span class="pill ${t.priority}">${t.priority.charAt(0).toUpperCase()+t.priority.slice(1)}</span></td>
      <td><span class="pill ${t.status}">${t.status==='inprogress'?'In Progress':t.status.charAt(0).toUpperCase()+t.status.slice(1)}</span></td>
      <td>${assignee?assignee.name:'—'}</td>
      <td style="color:var(--text2);font-size:12px">${formatDate(t.created)}</td>
    </tr>`;
  }).join('');
}

function openNewTicketModal(){
  document.getElementById('ticketSubject').value='';
  document.getElementById('ticketDesc').value='';
  openModal('newTicketModal');
}

function createTicket(){
  const subject=document.getElementById('ticketSubject').value.trim();
  const desc=document.getElementById('ticketDesc').value.trim();
  if(!subject){showToast('Please enter a subject');return}
  const tid='T-'+String(db.tickets.length+1).padStart(3,'0');
  const ticket={id:tid,subject,description:desc,priority:document.getElementById('ticketPriority').value,category:document.getElementById('ticketCategory').value,status:'open',createdBy:currentUser.id,assignedTo:db.users.find(u=>u.role==='support')?.id||db.users.find(u=>u.role==='admin')?.id||currentUser.id,created:new Date().toISOString()};
  db.tickets.unshift(ticket);
  db.ticketMessages[tid]=[{userId:currentUser.id,text:desc||'Ticket submitted.',time:new Date().toISOString()}];
  closeModal('newTicketModal');
  showToast('Ticket '+tid+' submitted!');
  addNotif('New ticket '+tid+': "'+subject+'"','Ticket');
  renderTickets();updateUI();
}

function openTicket(tid){
  activeTicketId=tid;
  const ticket=db.tickets.find(t=>t.id===tid);
  if(!ticket)return;
  document.getElementById('ticketListView').style.display='none';
  document.getElementById('ticketDetailView').classList.add('active');
  document.getElementById('tdTitle').textContent=ticket.subject;
  document.getElementById('tdMeta').textContent=ticket.id+' · '+ticket.category+' · '+formatDate(ticket.created);
  document.getElementById('tdStatus').value=ticket.status;
  document.getElementById('tdPriority').value=ticket.priority;
  const creator=db.users.find(u=>u.id===ticket.createdBy);
  document.getElementById('tdCreator').textContent=creator?creator.name:'Unknown';
  document.getElementById('tdAssigned').innerHTML=db.users.map(u=>`<option value="${u.id}" ${u.id===ticket.assignedTo?'selected':''}>${u.name}</option>`).join('');
  renderTicketMessages();
}

function renderTicketMessages(){
  const wrap=document.getElementById('ticketMessages');
  const msgs=db.ticketMessages[activeTicketId]||[];
  wrap.innerHTML='';
  msgs.forEach(m=>{
    const isOwn=m.userId===currentUser.id;
    const user=db.users.find(u=>u.id===m.userId);
    const avH=user?.avatar?`<img src="${user.avatar}" style="width:100%;height:100%;object-fit:cover">`:(user?.name.charAt(0)||'?');
    const el=document.createElement('div');
    el.className='msg-row '+(isOwn?'own':'');
    el.innerHTML=`<div class="msg-avatar" style="background:linear-gradient(135deg,var(--accent),var(--accent2))">${avH}</div>
      <div class="msg-content"><div class="msg-meta"><span class="msg-name">${esc(user?.name||'Unknown')}</span><span class="msg-time">${formatTime(m.time)}</span></div>
      <div class="msg-bubble">${esc(m.text)}</div></div>`;
    wrap.appendChild(el);
  });
  scrollBot('ticketMessages');
}

function sendTicketMsg(){
  const input=document.getElementById('ticketInput');
  const text=input?.value.trim();
  if(!text||!activeTicketId)return;
  if(!db.ticketMessages[activeTicketId])db.ticketMessages[activeTicketId]=[];
  db.ticketMessages[activeTicketId].push({userId:currentUser.id,text,time:new Date().toISOString()});
  input.value='';
  renderTicketMessages();
  const ticket=db.tickets.find(t=>t.id===activeTicketId);
  if(ticket&&ticket.status==='open'){ticket.status='inprogress';document.getElementById('tdStatus').value='inprogress'}
}

function closeTicketDetail(){
  activeTicketId=null;
  document.getElementById('ticketListView').style.display='flex';
  document.getElementById('ticketDetailView').classList.remove('active');
  renderTickets();
}

function updateTicketStatus(){const t=db.tickets.find(t=>t.id===activeTicketId);if(t)t.status=document.getElementById('tdStatus').value}
function updateTicketAssign(){const t=db.tickets.find(t=>t.id===activeTicketId);if(t)t.assignedTo=parseInt(document.getElementById('tdAssigned').value)}

//  NOTIFICATIONS
function addNotif(text,type){
  notifications.unshift({id:db.nextId++,text,type,time:new Date().toISOString(),read:false});
  renderNotifs();
}

function renderNotifs(){
  const unread=notifications.filter(n=>!n.read).length;
  const badge=document.getElementById('notifBadge');
  if(unread>0){badge.textContent=unread>9?'9+':unread;badge.style.display='flex'}else{badge.style.display='none'}
  const list=document.getElementById('notifList');
  if(!list)return;
  if(!notifications.length){list.innerHTML='<div class="empty-state" style="padding:24px"><div class="es-icon">🔔</div><p>No notifications</p></div>';return}
  list.innerHTML=notifications.slice(0,15).map(n=>`
    <div class="notif-item ${n.read?'':'unread'}" onclick="markNotifRead(${n.id})">
      <div class="notif-dot ${n.read?'read':''}"></div>
      <div><div class="notif-text">${esc(n.text)}</div><div class="notif-time">${formatTime(n.time)} · ${n.type}</div></div>
    </div>`).join('');
}

function markNotifRead(id){
  const n=notifications.find(x=>x.id===id);
  if(n)n.read=true;
  renderNotifs();
}

function clearNotifs(){notifications=[];renderNotifs()}

function toggleNotifPanel(){
  const panel=document.getElementById('notifPanel');
  const isOpen=panel.classList.toggle('open');
  if(isOpen){notifications.forEach(n=>n.read=true);renderNotifs()}
}

function closeNotifPanel(){document.getElementById('notifPanel')?.classList.remove('open')}

//  PIN INPUTS (custom 4-digit)
function buildPinInputs(containerId, name){
  const c=document.getElementById(containerId);
  c.innerHTML=Array.from({length:4},(_,i)=>`
    <input class="pin-digit" type="password" maxlength="1" inputmode="numeric" id="${name}_${i}"
      oninput="pinAutoTab('${name}',${i})" onkeydown="pinBackspace(event,'${name}',${i})">`).join('');
}

function pinAutoTab(name,i){
  const el=document.getElementById(`${name}_${i}`);
  if(el.value&&i<3)document.getElementById(`${name}_${i+1}`)?.focus();
}

function pinBackspace(e,name,i){
  if(e.key==='Backspace'&&!document.getElementById(`${name}_${i}`).value&&i>0)
    document.getElementById(`${name}_${i-1}`)?.focus();
}

function getPinValue(name){
  return Array.from({length:4},(_,i)=>document.getElementById(`${name}_${i}`)?.value||'').join('');
}

//  MODALS
function openModal(id){document.getElementById(id).classList.add('active')}
function closeModal(id){document.getElementById(id).classList.remove('active')}

//  HELPERS
function scrollBot(id){const el=document.getElementById(id);if(el)setTimeout(()=>el.scrollTop=el.scrollHeight,60)}

function formatTime(iso){
  if(!iso)return'';
  const d=new Date(iso),now=new Date();
  if(d.toDateString()===now.toDateString())return d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  return d.toLocaleDateString([],{month:'short',day:'numeric'});
}

function formatDate(iso){
  if(!iso)return'';
  return new Date(iso).toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'});
}

function esc(str){
  const d=document.createElement('div');
  d.appendChild(document.createTextNode(str||''));
  return d.innerHTML;
}

let toastTimer=null;
function showToast(msg){
  const t=document.getElementById('toast');
  t.textContent=msg;t.style.opacity='1';
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>t.style.opacity='0',2800);
}

// Close modal on overlay click
document.addEventListener('click',e=>{
  if(e.target.classList.contains('modal-overlay'))e.target.classList.remove('active');
  if(!e.target.closest('#notifPanel')&&!e.target.closest('#notifBtn'))closeNotifPanel();
});

//  INIT
initDefaultGroups();