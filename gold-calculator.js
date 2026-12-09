(() => {
  'use strict';
  const LABELS=['산적만','산적 + 콜라','산적 + 산타','산적 + 콜라 + 산타'];
  function effect(figures,id,grade,percent){
    if(!Number.isInteger(grade)||grade<0||grade>4||!Number.isFinite(percent)||percent<0||percent>100)throw new Error('등급과 퍼센트(0~100)를 확인하세요.');
    const text=figures.find(f=>f.id===id)?.grades[grade]?.effect;
    const range=text?.match(/([\d.]+)~([\d.]+)\s*코인/);
    if(!range)throw new Error('피규어 효과 자료를 읽을 수 없습니다.');
    return +range[1]+(+range[2]-range[1])*percent/100;
  }
  function summon(balance,bandits){
    // The requested bandits are assumed to be among the earliest summons.
    let count=0,spent=0,price=20;
    while(balance>=price){balance-=price;spent+=price;count++;if(count<=bandits)balance+=10;price+=2;}
    if(count<bandits)throw new Error(`산적 ${bandits}기를 확보할 수 없습니다. 이 조건에서 소환 가능한 수는 ${count}기입니다.`);
    return {count,spent,remaining:balance,nextCost:price};
  }
  function calculate({bandits,cola,santa},data,runs=20000){
    if(!Number.isInteger(bandits)||bandits<0||bandits>30)throw new Error('산적 수는 0~30 사이의 정수로 입력하세요.');
    if(![cola,santa].every(v=>Number.isFinite(v)&&v>=0))throw new Error('피규어 수치를 확인하세요.');
    if(!Number.isInteger(runs)||runs<1)throw new Error('반복 횟수가 올바르지 않습니다.');
    const n=24*bandits,cdf=[];let probability=.95**n,total=probability;
    cdf.push(total);for(let k=1;k<=n;k++){probability*=((n-k+1)/k)*(.05/.95);total+=probability;cdf.push(total);}cdf[n]=1;
    let seed=20261209;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    function income(){const u=random();let lo=0,hi=n;while(lo<hi){const mid=(lo+hi)>>1;if(cdf[mid]<u)lo=mid+1;else hi=mid;}return lo*10;}
    const sums={30:[0,0,0,0],80:[0,0,0,0]},squares={30:[0,0,0,0],80:[0,0,0,0]},summons=[];
    for(let trial=0;trial<runs;trial++){
      const gold=[250,250,250,250];
      for(const [wave,start,kill] of data.waves){
        const banditIncome=wave>=4&&wave<=29?income():0;
        const time=(wave-1)*20,golem=time>=120&&(time-120)%180===0;
        for(let i=0;i<4;i++){
          gold[i]+=Math.min(gold[i]*.1,10000)+start+(i%2?cola:0);
          if(wave===4){const info=summon(gold[i],bandits);gold[i]=info.remaining;if(trial===0)summons[i]=info;}
          gold[i]+=kill+banditIncome+(i>=2&&golem?santa:0);
          if(sums[wave]){sums[wave][i]+=gold[i];squares[wave][i]+=gold[i]**2;}
        }
      }
    }
    return {runs,summons,rows:LABELS.map((label,i)=>({label,points:[30,80].map(wave=>{
      const mean=sums[wave][i]/runs,base=sums[wave][0]/runs;
      return {wave,mean,delta:mean-base,percent:(mean/base-1)*100,se:Math.sqrt(Math.max(0,squares[wave][i]/runs-mean**2)/runs)};
    })}))};
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={effect,summon,calculate};return;}
  const root=document.getElementById('goldCalculator');if(!root)return;
  const figures=window.BLOB_FIGURE_DATA||[],data=JSON.parse(document.getElementById('goldCalculatorData').textContent);
  const options=id=>figures.find(f=>f.id===id).grades.map((g,i)=>`<option value="${i}" ${i===4?'selected':''}>${g.grade}</option>`).join('');
  root.innerHTML=`<header><p class="gold-eyebrow">침공 · 산적과 피규어</p><h2>골드 계산기</h2><p>같은 산적 운으로 네 조합을 비교하고, 30·80라운드에 남는 골드를 확인하세요.</p></header>
    <form class="gold-controls"><label>처음 확보할 산적 수<input name="bandits" type="number" min="0" max="30" step="1" value="3" required></label>
    ${[['cola','콜라','cola-blob'],['santa','산타','santa-blob']].map(([key,name,id])=>`<fieldset><legend>${name} 블롭</legend><label>등급<select name="${key}Grade">${options(id)}</select></label><label>등급 내 퍼센트<input name="${key}Percent" type="number" min="0" max="100" step="1" value="50" required></label><p class="gold-effect" data-effect="${key}"></p></fieldset>`).join('')}
    <button type="submit">골드 계산하기</button></form><p class="gold-status" role="status" aria-live="polite"></p><div class="gold-results"></div>
    <details class="gold-assumptions"><summary>계산 조건과 결과 읽는 법</summary><ul>
    <li>침공, 시작 250골드, 보스 포함 모든 라운드 20초. 30라운드는 10분, 80라운드는 26분 40초입니다.</li>
    <li>4라운드 시작 보상과 금고를 받은 후, 소환 비용 20·22·24…골드를 더 낼 수 없을 때까지 소환합니다. 설정한 산적은 먼저 확보한다고 가정하며, 소환 시 각 10골드도 다시 소환에 사용합니다. 다른 유닛은 추가 골드 수입이 없습니다.</li>
    <li>산적은 4~29라운드만 계속 공격합니다(공격속도 1.2, 공격당 5% 확률로 10골드). 30라운드부터 제외하며 판매 골드는 더하지 않습니다. 4라운드 시작 소환 이후에는 추가 지출이 없습니다.</li>
    <li>금고 11레벨: 매 라운드 시작 잔액의 10%, 한 번에 최대 10,000골드. 1라운드에도 적용하며 해당 라운드 기본 보상·콜라 수입은 같은 라운드 금고 이자에 포함하지 않습니다.</li>
    <li>피규어는 1라운드부터 적용합니다. 퍼센트는 등급 내 최솟값~최댓값 사이의 위치입니다. 내 골렘은 120초부터 180초마다 즉시 소환·처치하여 30라운드까지 3회, 80라운드까지 9회입니다. 상대 골렘 수입은 제외합니다.</li>
    <li>내 일반 몬스터·보스 처치 및 기본 웨이브 보상을 포함합니다. 퀘스트·다른 유물·펫·히든·추가 지출은 제외합니다. 1~3라운드에도 기본 처치 보상을 모두 얻는다고 가정합니다.</li>
    <li>고정 난수 20,000회 평균이며 실전 확정 수입이 아닙니다. 같은 설정은 같은 결과를 냅니다. 골렘 보상은 라운드 시작 금고 뒤에 지급하며, 실제 지급 순서와 소수점 처리에 따라 차이가 생길 수 있습니다.</li>
    <li>피규어 효과는 가이드 공통 자료, 웨이브 수치는 2.0.19 추출 자료, 금고 지급 순서는 2.0.12 분석 모델을 사용합니다. 최신 버전의 실전 재현을 보장하지 않습니다.</li></ul></details>`;
  const form=root.querySelector('form'),status=root.querySelector('.gold-status'),results=root.querySelector('.gold-results'),button=form.querySelector('button');
  const fmt=n=>Math.round(n).toLocaleString('ko-KR'),decimal=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
  function settings(){
    const value=name=>Number(form.elements[name].value);
    return {bandits:value('bandits'),cola:effect(figures,'cola-blob',value('colaGrade'),value('colaPercent')),santa:effect(figures,'santa-blob',value('santaGrade'),value('santaPercent'))};
  }
  function effects(){try{const s=settings();root.querySelector('[data-effect="cola"]').textContent=`웨이브당 ${decimal(s.cola)}골드`;root.querySelector('[data-effect="santa"]').textContent=`내 골렘당 ${decimal(s.santa)}골드`;}catch{}}
  form.addEventListener('input',()=>{effects();results.replaceChildren();status.textContent='설정이 변경되었습니다. 계산하기를 눌러주세요.';});
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(!form.reportValidity())return;
    button.disabled=true;results.replaceChildren();status.textContent='20,000회 계산 중…';
    for(const input of form.querySelectorAll('input,select'))input.disabled=true;
    try{const s=settings();await new Promise(resolve=>setTimeout(resolve,30));const result=calculate(s,data);
      results.innerHTML=[30,80].map((wave,j)=>`<section class="gold-result-card"><h3>${wave}라운드 종료</h3><p>${wave===30?'10분 · 내 골렘 3회':'26분 40초 · 내 골렘 9회'}</p><div class="gold-table-wrap"><table><thead><tr><th scope="col">조건</th><th scope="col">평균 골드</th><th scope="col">산적만 대비</th></tr></thead><tbody>${result.rows.map((row,i)=>{const p=row.points[j];return `<tr><th scope="row">${row.label}</th><td>${fmt(p.mean)}</td><td>${i?`${p.delta>=0?'+':''}${fmt(p.delta)} (${decimal(p.percent)}%)`:'—'}</td></tr>`;}).join('')}</tbody></table></div></section>`).join('')+
      `<section class="gold-summons"><h3>4라운드 소환 결과</h3>${[0,1].map(i=>{const v=result.summons[i];return `<p><strong>콜라 ${i?'있음':'없음'}</strong> · 총 ${v.count}기 중 산적 ${s.bandits}기 · ${fmt(v.spent)}골드 사용 · ${decimal(v.remaining)}골드 남음 (다음 소환 ${v.nextCost}골드)</p>`;}).join('')}<p>산적 공격 수입 기대값: ${fmt(s.bandits*24*26*.05*10)}골드 · 소환 보너스 ${s.bandits*10}골드는 소환 비용에 재사용</p></section>`;
      status.textContent='계산 완료 · 20,000회 평균 · 설정한 두 피규어의 조합을 비교합니다.';
    }catch(error){status.textContent=error.message;}finally{button.disabled=false;for(const input of form.querySelectorAll('input,select'))input.disabled=false;}
  });
  effects();status.textContent='산적 수와 피규어를 설정한 후 계산하기를 눌러주세요.';
})();
