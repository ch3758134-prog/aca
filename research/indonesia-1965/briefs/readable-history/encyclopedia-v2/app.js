(function(){
"use strict";
var db=window.HIST, main=document.getElementById("main"), menu=document.getElementById("menu");
var state={view:"read",id:"chapter-01",q:"",from:"",to:"",page:0};
var PAGE=35;
var labels={g30s:"九三〇事件专题",read:"连续历史",legacy:"旧正文备查",chrono:"同期事实记录",organizations:"组织与成员",people:"人物档案",events:"事件与会议",sources:"史料出处",coverage:"研究缺口"};
var smap=new Map(db.sources.map(function(x){return [x.id,x]}));
var cmap=new Map(db.claims.map(function(x){return [x.id,x]}));
var omap=new Map(db.organizations.map(function(x){return [x.id,x]}));
function E(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function low(s){return String(s||"").toLowerCase()}
function safe(u){return /^https?:\/\/[^\s]+$/.test(u||"")?u:""}
function qterms(){return low(state.q).trim().split(/\s+/).filter(Boolean)}
function hits(v){var t=low(v);return qterms().every(function(x){return t.includes(x)})}
function urlFor(view,id){return "#"+view+(id?"/"+encodeURIComponent(id):"")}
function button(txt,view,id){return '<button class="linkbtn" data-go="'+E(view)+'" data-id="'+E(id||"")+'">'+E(txt)+'</button>'}
function tag(txt,cls){return '<span class="tag '+(cls||"")+'">'+E(txt)+'</span>'}
function title(t,d){return '<div class="head"><h2>'+E(t)+'</h2><p>'+E(d)+'</p></div>'}
function stats(){return '<div class="stats">'+[['研究事实',db.claims.length],['来源记录',db.sources.length],['组织档案',db.organizations.length],['人员档案',db.people.length],['事件条目',db.events.length],['覆盖事项',db.coverage.length]].map(function(a){return '<span class="stat"><b>'+a[1]+'</b> '+a[0]+'</span>'}).join("")+'</div>'}
function tools(extra){return '<div class="tools"><input type="search" id="q" placeholder="检索姓名、组织、史实、出处（Enter确认）" value="'+E(state.q)+'" autocomplete="off">'+(extra||"")+'</div>'}
function citeButtons(ids){if(!ids||!ids.length)return tag("本条暂无来源ID","warn");return ids.map(function(id){return button(id,"sources",id)}).join(" &nbsp; ")}
function fact(c){return '<section class="panel fact" id="f'+E(c.id)+'"><div class="kicker">'+E(c.id)+'　·　'+E(c.period||"时间尚待核查")+'</div><div class="fact-text">'+E(c.text)+'</div><div>'+tag(c.type||"事实性质未分类")+tag(c.confidence||"信度待核",/high/i.test(c.confidence||"")?"good":"warn")+'</div><div class="fact-refs">'+citeButtons(c.source_ids)+' &nbsp; <button class="linkbtn" data-expand="'+E(c.id)+'">依据／限制／待查</button></div><div class="detail"><b>依据与限制</b><p>'+E(c.basis||"未记录")+'</p><b>下一步核查</b><p>'+E(c.next||"未记录")+'</p></div></section>'}
function pages(rows,make){var count=rows.length,p=state.page;var subset=rows.slice(p*PAGE,(p+1)*PAGE);return '<div class="count">'+count+' 条匹配 · 当前显示 '+(count?p*PAGE+1:0)+'—'+Math.min(count,(p+1)*PAGE)+'</div><div class="facts">'+(subset.length?subset.map(make).join(""):'<div class="empty">没有符合条件的记录；可尝试减少关键词。</div>')+'</div><div class="pager"><button class="btn" data-page="-1" '+(p?"":"disabled")+'>上一页</button><span class="micro">'+(p+1)+' / '+Math.max(1,Math.ceil(count/PAGE))+' 页</span><button class="btn" data-page="1" '+((p+1)*PAGE<count?"":"disabled")+'>下一页</button></div>'}
function roleList(arr){
 if(!arr.length)return '<p class="micro">尚无已整理的逐人任职或会议身份；不能据此判定当时组织不存在成员。</p>';
 return arr.map(function(r){
   var p=r.person_id&&db.people.find(function(x){return x.id===r.person_id});
   var who=p?button(r.person,"people",r.person_id):'<b>'+E(r.person)+'</b>';
   var org=omap.get(r.organization);
   var where=org?button(org.name,"organizations",org.id):tag(r.organization||"所属机构未核","warn");
   return '<div class="role">'+who+' '+tag(r.date)+tag(r.role)+'<p><b>对应机构：</b>'+where+'</p><p>'+E(r.type)+'。'+E(r.evidence)+'</p><div>'+((r.claims||[]).length?r.claims.map(function(id){return button(id,"chrono",id)}).join(" &nbsp; "):tag("未配到现行事实编号","warn"))+'</div></div>';
 }).join("");
}

function processItem(x,idx){
  var persons=(x.people||[]).map(function(id){var p=db.people.find(function(z){return z.id===id});return p?button(p.title.split(/[（(]/)[0],"people",id):tag(id,"warn")}).join("　");
  var orgs=(x.orgs||[]).map(function(id){var o=omap.get(id);return o?button(o.name,"organizations",id):tag(id,"warn")}).join("　");
  var refs=(x.claims||[]).map(function(id){return '<button class="linkbtn" data-go="chrono" data-id="'+E(id)+'">'+E(id)+'</button>'}).join(" &nbsp; ");
  var ext=(x.evidence_urls||[]).filter(function(z){return z&&safe(z.url)}).map(function(z){return '<a href="'+E(z.url)+'" target="_blank" rel="noopener noreferrer">'+E(z.label||"已定位的外部史料")+'</a>'}).join('；');
  return '<article class="panel process" id="'+E(x.id)+'"><div class="kicker">历史过程 '+String(idx+1).padStart(2,"0")+'　'+E(x.period)+'</div><h3 class="process-title">'+E(x.title)+'</h3><div class="reader">'+String(x.body||"").split(/\n+/).filter(Boolean).map(function(p){if(p.indexOf("研究缺口｜")===0){var v=p.slice("研究缺口｜".length),i=v.indexOf("：");return '<aside class="research-gap" aria-label="尚未解决的历史认识"><b class="gap-label">研究缺口 · '+E(i>=0?v.slice(0,i):"待核历史关系")+'</b><p>'+E(i>=0?v.slice(i+1):v)+'</p></aside>'}return "<p>"+E(p)+"</p>"}).join("")+'</div>'+
  '<div class="process-related"><div><b>涉及的历史组织：</b> '+(orgs||'<span class="micro">本段不预设某组织为唯一主体</span>')+'</div>'+
  '<div><b>可继续调查的人物：</b> '+(persons||'<span class="micro">具体参与人尚未逐名整理</span>')+'</div>'+
  '<div><b>研究事实：</b> '+(refs||tag("该段尚未挂接单项事实编号","warn"))+'</div>'+(ext?'<div><b>可核查史料：</b>'+ext+'</div>':'')+'</div>'+
  (x.note?'<div class="process-limit"><b>证据边界：</b>'+E(x.note)+'</div>':'')+'</article>'
}
function renderProcesses(){
  var items=db.processes||[], selected=items.find(function(x){return x.id===state.id});
  var toc='<details class="panel process-toc" open><summary>浏览具体历史过程（'+items.length+'项）</summary><div class="process-items">'+items.map(function(x,i){return '<button class="process-tab '+(selected&&x.id===selected.id?"selected":"")+'" data-go="read" data-id="'+E(x.id)+'"><span>'+String(i+1).padStart(2,"0")+'</span><span>'+E(x.title)+'</span></button>'}).join("")+'</div></details>';
  var header=title("印度尼西亚共产主义运动及其社会世界","沿具体组织活动、社会生产、人员联系和制度变化阅读。日期是事件发生时的证据坐标，不预设某一次政治危机是此前历史必然要抵达的终点。")+stats();
  var buttons='<div class="process-actions"><button class="btn '+(!selected?"active":"")+'" data-go="read">顺读全部过程</button>　'+button("查某一时期发生的事实","chrono",selected?(selected.period.match(/1[6789]\d{2}|20\d{2}/)||[])[0]||"":"")+'　'+button("对照原有14章","legacy","")+'</div>';
  var caution='<div class="notice">正文保留已查明的事实、可检验解释和尚未闭合的历史关系。标注“研究缺口”的段落说明此处缺失的事实、当前判断边界和实际检索方向；它不是结论，也不是结束调查。可继续阅读后续已经独立查明的事实，但不应将跨过缺口视为因果关系成立。　<a href="../../../archive/records/g30s-integrated-research.md">统一研究底稿（含来源及核查状态）</a></div>';
  if(selected){
    var i=items.indexOf(selected);
    return header+buttons+caution+'<div class="process-layout">'+toc+'<div class="process-body">'+processItem(selected,i)+'<div class="pager"><button class="btn" data-go="read" data-id="'+E(items[Math.max(i-1,0)].id)+'" '+(i===0?"disabled":"")+'>上一过程</button><span class="micro">'+(i+1)+" / "+items.length+'</span><button class="btn" data-go="read" data-id="'+E(items[Math.min(i+1,items.length-1)].id)+'" '+(i===items.length-1?"disabled":"")+'>下一过程</button></div></div></div>';
  }
  return header+buttons+caution+toc+'<div class="process-body full">'+items.map(processItem).join("")+'</div><div class="panel"><h3>继续查阅历史关联</h3><p>以上只是已找到事实的连续重组。仍需沿不同组织具体成员、地区机关、工厂和村庄延伸。</p>'+button("组织及当时成员","organizations","")+'　'+button("逐项核查事实来源","chrono","")+'　'+button("查看研究缺口","coverage","")+'</div>';
}

function render930(){
 var groups=[
 ["pki-origins","印共的形成、分裂与重建","以组织自身为主线：领导机关、社会基础、早期革命经验与组织接续；保留1927—45及1948—51的断点。",["pr-004","pr-006","pr-011","pr-015","pr-017","pr-018","pr-019","pr-020","pr-020a","pr-021","pr-022","pr-022-pki-constitution","pr-022b"]],
 ["pki-practice","印共的组织发展与政治实践","1954年纲领和党章确立后，组织、选举、企业和国家参与、经济政策、土地改革、地方差异如何变化。",["pr-024b","pr-024-plantation-bargaining","pr-025","pr-026","pr-026-cc-congress","pr-026-pki-state","pr-027","pr-027-pki-economic-theory","pr-027-land-courts","pr-027-pki-legislation","pr-027c","pr-027f","pr-028","pr-028-party-conference-1964","pr-028-pki-regions"]],
 ["background","1965年以前的政治处境与军政关系","党内常规工作、国防政策、长期军事政治联系与危机前正式决策；明确呈现未取得的1965年中央报告。",["pr-027d","pr-028-sukarnoist","pr-029","pr-029-pki-military-history","pr-029-pki-1965-plenum"]],
 ["authority","九三〇事件与印共的政治失败","政治局讨论、个人参与、全党授权与公开政治主张，继而考察总统权威、全国清算与国家制度变更。",["pr-030","pr-031","pr-031-authority"]],
 ["foreign","外部国家与国际关系","政策选择、外交记录、实际介入及其证据限度。",["pr-032-foreign-policy"]],
 ["regions","地区社会与政治镇压","企业、地方机关、政治组织、农户与迁离家庭的不同经历。",["pr-032","pr-032a","pr-033a","pr-033b","pr-033e","pr-033f"]],
 ["underground","地下组织、路线与海外联系","幸存干部的组织分化、政治总结及文本传播。",["pr-033","pr-033c","pr-033-exile-delegation","pr-033d","pr-034"]],
 ["aftermath","拘押、家庭与社会制度的延续","国家制度、职业、居住、家庭及土地关系的长期改变。",["pr-034-blitar-food","pr-034-blitar-foster","pr-034-blitar-civil","pr-035","pr-035a","pr-035b","pr-035c","pr-035d","pr-035e","pr-035f","pr-035g","pr-035h","pr-035i","pr-035j","pr-036a","pr-036d"]]
 ];
 var all=db.processes||[], selected=groups.find(function(g){return g[0]===state.id;});
 var tabs='<div class="chapter-nav"><button class="btn '+(!selected?"active":"")+'" data-go="g30s">全部专题</button>'+groups.map(function(g){return '<button class="btn '+(g===selected?"active":"")+'" data-go="g30s" data-id="'+E(g[0])+'">'+E(g[1])+'</button>'}).join("")+'</div>';
 var overview='<div class="panel"><h3>以印尼共产党为主体理解九三〇事件</h3><div class="reader"><p>从印共自身的组织形成、人员和资源、政治路线、实际工作出发，考察它怎样与国家、军队、其他政党及社会组织发生关系，怎样认识1965年的危机，以及事件以后组织如何遭到破坏和重新组合。不能把后来被镇压者一律视作运动参加者，也不能把1951年以来全部政治实践写成通向1965年的必然过程。</p><p>本专题与连续历史阅读使用同一批正文，不另写相互矛盾的专题摘要。已查明的事实直接写入相应历史过程；尚不清楚的关系在断点处标明，解释到哪里就停在哪里，不以概括性判断替代证据。尤其是1965年五月全会到九三〇运动的实际决策转变，目前仍有实质空白。研究不会因页面可读而停止。</p><p class="micro">来源链接附于各段。新增内容如未正式登记C/S编号，直接注明可复查文献及核验边界，不编造编号。<a href="../../../archive/records/g30s-integrated-research.md">查看统一研究底稿与继续追查路径</a>。</p></div></div>';
 var entities='<div class="panel"><h3>核心人物与组织档案</h3><p>'+["person-sukarno","person-aidit","person-suharto","person-sjam","person-sudisman","person-rewang","person-ruslan-widjajasastra","person-ismail-bakri"].map(function(id){var p=db.people.find(function(x){return x.id===id});return p?button(p.title,"people",id):""}).join("　")+'</p><p>'+["pki","pki-central-committee-1954","pki-central-committee-1959","pki-secretariat-1954","pkipolitburo","special","g30s","tni","pki-emergency-cc-1967","ccpkiabroad","pki-sudisman-jakarta-1966","pki-bakri-bandung-1966"].map(function(id){var o=omap.get(id);return o?button(o.name,"organizations",id):""}).join("　")+'</p><p>'+["event-pki-fifth-congress-1954","event-pki-sixth-congress-1959","event-pki-seventh-congress-1962","event-pki-national-conference-1964","event-foreign-channels","event-foreign-1965","event-supersemar","event-pki-bpkk-1968","event-blitar-1971-religious-detention","event-pertanu-petani-1966-land-defense","event-1968-westkal-refugee-committee"].map(function(id){var ev=db.events.find(function(x){return x.id===id});return ev?button(ev.title||ev.name||id,"events",id):""}).join("　")+'</p><p>'+button("1965年事实","chrono","1965")+'　'+button("1966年事实","chrono","1966")+'　'+button("1967年事实","chrono","1967")+'</p></div>';
 return title("印度尼西亚共产党与九三〇事件","组织史、政治实践、危机决策及失败后的组织与社会变迁。尚未解决的历史关系直接标明。")+tabs+(!selected?overview:"")+entities+
 (selected?[selected]:groups).map(function(g){return '<section class="topic-section"><div class="head"><h2>'+E(g[1])+'</h2><p>'+E(g[2])+'</p></div>'+g[3].map(function(id){var x=all.find(function(p){return p.id===id});return x?processItem(x,all.indexOf(x)):'<div class="notice">历史过程待同步：'+E(id)+'</div>'}).join("")+'</section>';}).join("")+tabs;
}

function renderRead(){var cc=db.chapters,cur=cc.find(function(x){return x.id===state.id})||cc[0];state.id=cur.id;return title("印度尼西亚共产主义运动：连续历史阅读","先读实际历史叙事，再沿人物、组织、事件和同期证据继续深入。旧版14章正文已完整迁入；其尚未充分展开的环节会在组织和事实记录中继续校勘。")+stats()+'<div class="notice">当前是百科结构重构版，并非声称14章历史研究已经穷尽。日期不等于预设结局，人物任职与事件参加者必须依据各时期材料认定。</div><div class="panel"><div class="kicker">选择阅读段落</div><div class="chapter-nav">'+cc.map(function(c,i){return '<button class="btn '+(cur.id===c.id?"active":"")+'" data-go="read" data-id="'+E(c.id)+'">'+String(i+1).padStart(2,"0")+'</button>'}).join("")+'</div><div class="line"></div><p class="micro">当前：'+E(cur.title)+'</p><div>'+button("查询该时期的事实","chrono",cur.years[0]||"")+'　'+button("查看组织与成员","organizations","")+'　'+button("查看人物档案","people","")+'</div></div><article class="panel reader">'+cur.html+'</article><div class="panel"><h3>继续查阅</h3><p class="micro">文中旧链接连接到原有完整人物、事件及来源注释；新组织与同期事实记录可按照具体姓名、日期和机关检索。</p>'+button("同期事实记录","chrono",cur.years[0]||"")+'　'+button("来源台账","sources","")+'　<a href="../indonesia-left-history-detailed-archive-1830-2026.html">较详细的既有档案阅读版</a></div>'}
function datePass(c){if(state.from&&(!c.year||c.year<Number(state.from)))return false;if(state.to&&(!c.year||c.year>Number(state.to)))return false;return true}
function renderChrono(){if(/^(\d{4})$/.test(state.id||"")&&!state.from){state.from=state.id;state.to=state.id}var a=db.claims.filter(function(c){return datePass(c)&&(!/^C\d+$/.test(state.id||"")||c.id===state.id)&&hits([c.id,c.text,c.period,c.type,c.basis,c.source_ids.join(" ")].join(" "))}).sort(function(a,b){return (a.year||9999)-(b.year||9999)||a.period.localeCompare(b.period)||a.id.localeCompare(b.id)});return title("同期事实与组织行动记录","研究主张按照材料注明的时期排序，保留原文与证据边界。注意：不同条目使用的日期精度不一致；“1920年代”的记录不是1920年当天发生。")+tools('<input class="year" id="from" type="number" placeholder="起始年" value="'+E(state.from)+'"><input class="year" id="to" type="number" placeholder="截止年" value="'+E(state.to)+'"><button class="btn" data-clear>清空</button>')+'<div class="info">这是原始事实台账的浏览视图，不将后来形成的历史解释伪装成同期行动。部分底稿仍为英文；点来源编号可查看文献名称、访问层级和可靠性限制。</div>'+pages(a,fact)}
function orgSearch(o,c){var t=low(c.text+" "+c.type),aliases=[o.name].concat(o.aliases||[]);return aliases.some(function(a){a=low(a);if(a.length<3)return false;if(/^[a-z0-9]+$/.test(a))return new RegExp("(^|[^a-z0-9])"+a+"(?=$|[^a-z0-9])").test(t);return t.includes(a)})}
function orgRelations(o){var a=(db.relations||[]).filter(function(r){return r.from===o.id||r.to===o.id});if(!a.length)return '';return '<div class="panel"><h3>与其他组织的实际联系、分化或区别</h3><p class="micro">明确关系性质，不将人员往来直接改写成组织隶属或统一指挥。</p>'+a.map(function(r){var other=omap.get(r.from===o.id?r.to:r.from);return '<div class="role"><b>'+E(r.type)+'</b> '+(other?button(other.name,'organizations',other.id):tag('关联机构待补'))+tag(r.period)+'<p>'+E(r.note)+'</p><p>'+citeButtons(r.claims)+'</p></div>'}).join('')+'</div>'}
function entityContext(kind,id){
 var field=kind==="people"?"people":"orgs", roles=(db.roles||[]).filter(function(r){return kind==="people"?r.person_id===id:r.organization===id;});
 var processes=(db.processes||[]).filter(function(x){return (x[field]||[]).includes(id);});
 var events=(db.events||[]).filter(function(x){return (x[field]||[]).includes(id);});
 var ids=new Set(); roles.forEach(function(r){(r.claims||[]).forEach(function(c){ids.add(c);});});
 var rows=Array.from(ids).map(function(c){return cmap.get(c);}).filter(Boolean);
 return '<div class="panel entity-context"><h3>已明确关联的正文、事件与任职证据</h3><p class="micro">依据实体ID与任职事实编号建立反向索引，不用姓名文字命中推定身份。正文中的关联也不等于证明其参与全部行动。</p>'+
 '<h4>历史过程（'+processes.length+'）</h4>'+(processes.length?processes.map(function(x){return '<p>'+button(x.title,"read",x.id)+' '+tag(x.period)+'</p>';}).join(""):'<p class="micro">尚无直接关联的历史过程。</p>')+
 '<h4>独立事件（'+events.length+'）</h4>'+(events.length?events.map(function(x){return '<p>'+button(x.title,"events",x.id)+' '+tag(x.period)+'</p>';}).join(""):'<p class="micro">尚无直接关联的事件。</p>')+
 '<h4>任职记录所附正式事实（'+rows.length+'）</h4>'+(rows.length?rows.map(function(c){return button(c.id,"chrono",c.id);}).join("　"):'<p class="micro">尚无明确任职事实编号。</p>')+'</div>';
}
function orgDetail(o){var rr=db.roles.filter(function(x){return x.organization===o.id}).sort(function(a,b){return a.date.localeCompare(b.date)});var ff=db.claims.filter(function(c){return orgSearch(o,c)}).sort(function(a,b){return (a.year||9999)-(b.year||9999)});return title(o.name,"组织档案，所示期间和成员关系按目前能够核对的材料编排；同名或相关组织并不自动属于统一领导机构。")+'<div class="panel">'+tag(o.kind)+tag(o.period)+'<p class="org-intro">'+E(o.description)+'</p><div>'+o.aliases.map(function(x){return tag(x)}).join("")+'</div></div><div class="panel"><h3>已整理的成员、职务及参会身份</h3><div class="notice">同一人可在不同组织同时活动；参加某次会议不等于成为该组织中央委员。本表不是完整成员名册。</div>'+roleList(rr)+'</div>'+orgRelations(o)+entityContext("organizations",o.id)+'<div class="panel"><h3>涉及该组织的研究记录</h3><p class="micro">按照组织名称与别名在现有事实记录中匹配；命中仅证明文字提及，不代表该组织统一批准或指挥相关事件。</p></div>'+pages(ff,fact)}
function renderOrgs(){var o=db.organizations.find(function(x){return x.id===state.id});if(o)return orgDetail(o);var a=db.organizations.filter(function(x){return hits(x.name+" "+x.kind+" "+x.period+" "+x.description+" "+x.aliases.join(" "))});return title("组织、派系与历次成员","目前已纳入的组织对象；不同组织的机关、个人成员、附属关系及同盟关系分开记录。")+tools()+stats()+pages(a,function(x){var rr=db.roles.filter(function(r){return r.organization===x.id});return '<div class="panel"><div class="kicker">'+E(x.kind)+' · '+E(x.period)+'</div><h3>'+button(x.name,"organizations",x.id)+'</h3><p>'+E(x.description)+'</p><div>'+tag("已整理 "+rr.length+" 条成员／身份记录")+'</div></div>'})}
function personRoles(p){
 // A source claim with only a surname/alias may not be attached to a person page.
 // Unresolved officers remain visible on the organization page without a false identity link.
 return db.roles.filter(function(r){return r.person_id===p.id;});
}
function personClaims(p){var cn=p.title.split(/[（(]/)[0].trim(),en=(p.title.match(/\(([^)]+)\)/)||[])[1]||"";return db.claims.filter(function(c){return (cn.length>=3&&c.text.includes(cn))||(en.length>=5&&low(c.text).includes(low(en)))}).sort(function(a,b){return (a.year||9999)-(b.year||9999)})}
function renderPeople(){var p=db.people.find(function(x){return x.id===state.id});if(p)return title(p.title,"人物在当时的身份、行动与组织联系应逐条核对。后来的职务不得前移到早年的事件。")+'<div class="panel"><p>'+E(p.description)+'</p>'+(p.legacy_url?'<a href="'+E(p.legacy_url)+'">阅读原有完整人物说明</a>':'<span class="micro">此人已建立索引；原始传记、任职及组织名册仍待继续扩充。</span>')+'</div><div class="panel"><h3>现有任职或参与记录</h3>'+roleList(personRoles(p))+'</div>'+entityContext("people",p.id)+'<div class="panel"><h3>史料台账涉及此人的记录</h3><p class="micro">按照中文或拉丁拼写作文本检索，异名可能遗漏，同名可能误命中；不能自动认定成员资格。</p></div>'+pages(personClaims(p),fact);var a=db.people.filter(function(x){return hits(x.title+" "+x.description)});return title("人物档案","现有资料已接入并补充早期关键干部，仍需进一步补充基层干部、工会代表、地方官员及组织成员。")+tools()+pages(a,function(x){return '<div class="panel"><h3>'+button(x.title,"people",x.id)+'</h3><p>'+E(x.description)+'</p></div>'})}
function renderEvents(){
 var e=db.events.find(function(x){return x.id===state.id});
 if(e){
  var where=(e.orgs||[]).map(function(id){var o=omap.get(id);return o?button(o.name,"organizations",id):tag(id,"warn")}).join("　");
  var who=(e.people||[]).map(function(id){var p=db.people.find(function(x){return x.id===id});return p?button(p.title.split(/[（(]/)[0],"people",id):tag(id,"warn")}).join("　");
  var formal=(e.claims||[]).map(function(cid){return button(cid,"chrono",cid)}).join(" &nbsp; ");
  var documents=(e.evidence_urls||[]).filter(function(z){return z&&safe(z.url)}).map(function(z){return '<a class="source-url" target="_blank" rel="noopener noreferrer" href="'+E(z.url)+'">'+E(z.label||"查阅原始资料")+'</a>'}).join("；");
  var previous=e.legacy_url?'<a href="'+E(e.legacy_url)+'">原有事件说明与关联注释</a>':"";
  var connected=e.process_id?'<p><b>连续历史：</b>'+button("查看有关历史过程","read",e.process_id)+'</p>':"";
  return title(e.title,"独立事件档案：史实、行动者与原始来源分层阅读。")+
   '<article class="panel reader"><div class="kicker">'+E(e.period||"日期参见正文")+'</div><p>'+E(e.description).replace(/\n/g,"</p><p>")+'</p>'+
   (e.limitations?'<p class="process-limit"><b>核验边界：</b>'+E(e.limitations)+'</p>':"")+
   (where?'<p><b>涉及组织：</b>'+where+'</p>':"")+(who?'<p><b>相关人物：</b>'+who+'</p>':"")+connected+
   (formal?'<p><b>可追溯的正式事实记录：</b>'+formal+'</p>':"")+
   (documents?'<p><b>证据定位：</b>'+documents+'</p>':"")+
   (previous?'<p>'+previous+'</p>':"")+'</article>';
 }
 var a=db.events.filter(function(x){return hits(x.title+" "+x.description+" "+(x.period||""))});
 return title("事件与会议",db.events.length+"项独立历史事件与会议。组织、参加者、原始文献及其局限需逐项核实。")+
  tools()+pages(a,function(x){return '<div class="panel"><div class="kicker">'+E(x.period||"")+'</div><h3>'+button(x.title,"events",x.id)+'</h3><p>'+E(x.description.slice(0,330))+(x.description.length>330?"…":"")+'</p></div>'});
}
function sharedUrlKey(u){return String(u||"").trim().toLowerCase().replace(/^https?:\/\//,"").replace(/#.*$/,"").replace(/\/+$/,"")}
function sharedUrlCards(s){var key=sharedUrlKey(s.url);if(!key)return "";var matching=db.sources.filter(function(x){return x.id!==s.id&&sharedUrlKey(x.url)===key});if(!matching.length)return "";return '<div class="panel"><h3>共享来源网址（'+(matching.length+1)+'张登记卡）</h3><p class="micro">这些卡片使用同一网页地址，可能是同一原件的重复登记，也可能分别记录一份汇编中的不同卷项。<b>卡片数不等于独立证据数</b>，应核查具体文书、文件号和来源形成者。</p>'+matching.map(function(x){return '<div>'+button(x.id+" · "+x.title,"sources",x.id)+'</div>'}).join("")+'</div>'}
function renderSources(){var s=smap.get(state.id);if(s){var a=db.claims.filter(function(c){return c.source_ids.includes(s.id)});return title(s.id+" · "+s.title,"来源登记卡：作者、访问程度、局限与所引用的具体主张。")+'<div class="panel"><h3>'+E(s.title)+'</h3><p>'+E(s.creator)+' · '+E(s.date)+'</p>'+tag(s.kind)+tag(s.access)+'<p>'+E(s.note)+'</p>'+(safe(s.url)?'<a class="source-url" target="_blank" rel="noopener noreferrer" href="'+E(s.url)+'">打开原来源网页</a>':'<span class="micro">没有已确认的外部链接</span>')+'</div>'+sharedUrlCards(s)+'<div class="panel"><h3>引用此来源的事实记录（'+a.length+'）</h3></div>'+pages(a,fact)}var a=db.sources.filter(function(x){return hits([x.id,x.title,x.creator,x.date,x.kind,x.access,x.note].join(" "))});return title("史料与出处",db.sources.length+"条史料登记，始终区分原件已读、学术全文、摘要、目录、搜索片段与尚未取得的文件。")+tools()+pages(a,function(x){return '<div class="panel"><div class="kicker">'+E(x.id)+'</div><h3>'+button(x.title,"sources",x.id)+'</h3><p class="micro">'+E(x.creator)+' · '+E(x.date)+'</p>'+tag(x.kind)+tag(x.access)+'<p class="micro">'+E(x.note.slice(0,350))+'</p></div>'})}
function renderCoverage(){var a=db.coverage.filter(function(x){return hits([x.id,x.period,x.topic,x.status,x.note,x.priority].join(" "))});return title("证据范围与调查缺口",db.coverage.length+"项覆盖记录。这些不代表相同数量的已完成专题；不因已写出HTML或已有材料摘要而视为原始事实全部核实。")+tools()+pages(a,function(x){return '<div class="panel"><div class="kicker">'+E(x.id)+' · '+E(x.period)+'</div><h3>'+E(x.topic)+'</h3>'+tag(x.status,"warn")+tag(x.priority)+'<p>'+E(x.note)+'</p><p class="micro">'+E(x.path)+'</p></div>'})}
function draw(){document.getElementById("page-title").textContent=labels[state.view]||"连续阅读";document.getElementById("counts").textContent=db.claims.length+"条事实 · "+db.sources.length+"条来源";menu.querySelectorAll("[data-view]").forEach(function(b){b.classList.toggle("active",b.dataset.view===state.view)});
var f={g30s:render930,read:renderProcesses,legacy:renderRead,chrono:renderChrono,organizations:renderOrgs,people:renderPeople,events:renderEvents,sources:renderSources,coverage:renderCoverage}[state.view]||renderRead;main.innerHTML=f();var input=document.getElementById("q");if(input){input.onkeydown=function(e){if(e.key==="Enter"){state.q=input.value;state.page=0;draw()}};input.onchange=function(){state.q=input.value;state.page=0;draw()}}["from","to"].forEach(function(id){var el=document.getElementById(id);if(el)el.onchange=function(){state[id]=el.value;state.page=0;draw()}})}
function go(view,id){state.view=view;state.id=id||"";state.q="";state.from="";state.to="";state.page=0;location.hash="#"+view+(id?"/"+encodeURIComponent(id):"");draw();window.scrollTo(0,0)}
function syncHash(){var m;try{m=decodeURIComponent(location.hash.slice(1)).split("/")}catch(e){m=["read"]}if(labels[m[0]]){var id=m[1]||"";if(state.view!==m[0]||state.id!==id){state.q="";state.from="";state.to="";state.page=0}state.view=m[0];state.id=id}}
document.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;if(b.dataset.view){go(b.dataset.view,"");return}if(b.dataset.go){go(b.dataset.go,b.dataset.id||"");return}if(b.dataset.expand){var x=document.getElementById("f"+b.dataset.expand);if(x)x.classList.toggle("expanded");return}if(b.dataset.page){state.page=Math.max(0,state.page+Number(b.dataset.page));draw();window.scrollTo(0,0);return}if(b.hasAttribute("data-clear")){state.q="";state.from="";state.to="";state.id="";state.page=0;draw()}})
window.addEventListener("hashchange",function(){syncHash();draw()});
syncHash();
if(!db.claims.length||!db.sources.length||!db.chapters.length||!db.organizations.length){main.innerHTML='<div class="empty">研究数据未全部载入：请下载并保留整个 encyclopedia-v2 目录，不要仅保存 index.html。</div>';return}
draw();
})();