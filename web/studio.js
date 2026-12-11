/* Saját vektorgrafika. Csak statikus rajzelemeket alakítunk SVG-vé.
   Az egyedi azonosítók miatt több figura is szerepelhet egy képernyőn. */
window.Studio = (() => {
  const name = 'Hullám Bandi';
  let serial = 0;
  function svg(cls, view, drawing, label) {
    const id = 'tv' + (++serial) + '-';
    const box = document.createElement('div');
    box.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" class="' + cls + '" viewBox="0 0 ' + view + '">' +
      drawing.replaceAll('@', id) + '</svg>';
    const el = box.firstElementChild;
    if (label) {
      el.setAttribute('role','img');
      el.setAttribute('aria-label', label);
    } else el.setAttribute('aria-hidden','true');
    return el;
  }
  const paths = {
    book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
    sound:'M11 4 5 9H2v6h3l6 5z M15 8q4 4 0 8 M18 4q8 8 0 16',
    mute:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
    full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    exit:'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
    paper:'M13 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6 M9 15l1-4L19 2l3 3-9 9z M17 4l3 3',
    phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2z M11 18h2',
    users:'M9 13c-4 0-7 2-7 6v1h14v-1c0-4-3-6-7-6z M9 3a3.5 3.5 0 1 0 .01 0 M16 3a3.5 3.5 0 0 1 0 7 M18 13q4 1 4 7',
    signal:'M1 10v4m4-8v12M9 2v20m4-14v8m4-12v16m4-11v6',
    back:'M20 12H4m7-7-7 7 7 7', close:'M5 5l14 14M19 5 5 19',
    shuffle:'M3 6h2q3 0 7 6t7 6h2l-3-3m3 3-3 3 M3 18h2q2 0 4-3 M15 8q2-2 4-2h2l-3-3m3 3-3 3',
    send:'M2 3l20 9-20 9 3-9z M5 12h16',
    clock:'M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2',
    check:'M3 12l6 6L21 5', skip:'M4 5l11 7-11 7z M19 5v14'
  };
  const icon = key => svg('icon','24 24','<path d="'+paths[key]+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>');
  const linear = (id, colors, horizontal=false) =>
    '<linearGradient id="@'+id+'" x2="'+(+horizontal)+'" y2="'+(+!horizontal)+'">' +
    colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('') + '</linearGradient>';
  const radial = (id,colors,x='.4',y='.2') =>
    '<radialGradient id="@'+id+'" cx="'+x+'" cy="'+y+'" r=".8">'+
    colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('') + '</radialGradient>';
  const star = (x,y,r,c='#fff') => `<path fill="${c}" transform="translate(${x} ${y}) scale(${r/10})" d="M0-12Q1-1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12"/>`;

  // Kézzel rajzolt, döntött címbetűk, önálló kontúrral és térbeli peremmel.
  function logo() {
    const letters = {
      E:'M0 0H72V24H29V38H66V60H29V76H72V100H0Z',
      G:'M81 33H52Q51 22 41 22Q29 22 29 40V61Q29 79 42 79Q54 79 54 65H40V45H81V94Q63 102 40 102Q0 102 0 55V44Q0-2 42-2Q80-2 81 33Z',
      Y:'M0 0H31L44 36L57 0H87L58 63V100H29V63Z',
      H:'M0 0H29V37H54V0H83V100H54V62H29V100H0Z',
      U:'M0 0H29V63Q29 78 42 78T55 63V0H84V61Q84 102 42 102T0 61Z',
      L:'M0 0H29V75H70V100H0Z',
      Á:'M0 100L27 0H67L94 100H63L59 82H33L29 100ZM38 61H54L46 24Z M30-7L45-27H78L53-7Z',
      M:'M0 0H38L53 53L68 0H106V100H79V43L63 100H42L26 43V100H0Z',
      O:'M0 49Q0-2 43-2T86 49Q86 102 43 102T0 49ZM30 50Q30 79 43 79T56 50Q56 21 43 21T30 50Z',
      S:'M78 30H50Q49 20 38 20Q29 20 29 27C29 40 80 31 80 68Q80 102 39 102Q0 102 0 69H29Q30 80 41 80Q51 80 51 73C51 58 1 69 1 30Q1-2 40-2Q78-2 78 30Z',
      Z:'M0 0H78V22L37 76H79V100H0V77L41 24H0Z',
      N:'M0 0H30L57 53V0H84V100H55L27 48V100H0Z',
      '!':'M0 0H36L30 66H5ZM3 73H32V100H3Z'
    };
    function line(word,x,y,sx,sy,color) {
      const widths = {E:72,G:81,H:83,U:84,L:70,Á:94,M:106,O:86,S:80,Z:79,N:84};
      let dx=0;
      const shapes = [...word].map(l=>{
        const path = `<path transform="translate(${dx})" d="${letters[l]}"/>`;
        dx += widths[l]+5;
        return path;
      }).join('');
      return `<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill-rule="evenodd" stroke-linejoin="round">
      <g transform="translate(0 11)" stroke="#0a0638" stroke-width="17">${shapes}</g>
      <g transform="translate(0 6)" stroke="#4920a6" stroke-width="15">${shapes}</g>
      <g stroke="#180b54" stroke-width="13">${shapes}</g>
      <g transform="translate(0 3)" fill="${color==='ice'?'#988be2':'#0076bb'}">${shapes}</g>
      <g fill="url(#@${color})">${shapes}</g></g>`;
    }
    const pulse = '<path d="M0 0h35l6-9 6 19 8-29 9 38 7-27 6 8h32" fill="none" stroke="#35fff4" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
    return svg('logo','700 365',`<defs>${linear('ice',['#fff','#fff','#d9d4ff'])}${linear('mint',['#95fff4','#29fff2','#12cbea'])}</defs>
      <g transform="translate(40 43) rotate(-5 310 140) skewX(-9)">
      <g transform="translate(137 16)">${pulse}</g><g transform="translate(432 12)">${pulse}</g>
      ${line('EGY',263,-4,.59,.56,'ice')}
      ${line('HULLÁM',53,63,1.05,1.12,'ice')}
      ${line('HOSSZON!',18,186,1.02,1.02,'mint')}
      </g>${star(60,102,18,'#ffde68')}${star(651,174,13)}${star(605,33,12,'#ffde68')}`,
      'Egy hullámhosszon!');
  }

  function bandi(mood='welcome') {
    const poses = {
      // Fejdőlés, tekintet, a két pata helyzete és a fülek szöge.
      welcome: [-6,-5,0,[111,308],[419,260],-6],
      wait: [6,5,0,[188,416],[329,419],14],
      think: [10,-10,-10,[210,294],[305,410],8],
      count: [-4,0,-4,[90,267],[412,251],-14],
      surprise: [0,0,0,[141,262],[365,258],-18],
      clap: [-7,0,0,[214,362],[288,362],-5],
      pass: [-12,-12,1,[60,302],[135,381],12],
      win: [7,0,0,[68,186],[435,176],-15]
    };
    const [tilt,dx,dy,left,right,ears] = poses[mood];
    const is = (...ms)=>ms.includes(mood);
    const eye = (x,side) => {
      const high = is('surprise','count') || (side===1 && is('welcome','think','pass'));
      return `<g transform="translate(${x} 191)">
        <path class="brow" d="M-26 ${high?-48:-40}q24 ${high?-17:-11} 48 -6" stroke="#120d2c" fill="none" stroke-width="10" stroke-linecap="round"/>
        ${is('clap','win')?'<path d="M-25 5Q0-32 25 4" stroke="white" fill="none" stroke-width="10" stroke-linecap="round"/>':
        `<g class="blink">
          <ellipse rx="34" ry="40" fill="url(#@white)" stroke="#1b1039" stroke-width="4"/>
          <g transform="translate(${dx-3*side} ${dy+3})">
            <ellipse rx="${is('surprise')?14:22}" ry="${is('surprise')?17:27}" fill="url(#@iris)" stroke="#0f0b2a" stroke-width="3"/>
            <ellipse rx="${is('surprise')?10:17}" ry="${is('surprise')?14:22}" fill="#0b0824"/>
            <circle cx="-7" cy="-11" r="7.5" fill="white"/><circle cx="7" cy="5" r="3" fill="white"/>
          </g></g>`}
        </g>`;
    };
    const ear = `<g class="ear"><path d="M143 152Q87 128 32 148Q17 161 51 203Q105 255 152 184Z" fill="url(#@face)" stroke="#1c103c" stroke-width="7"/>
      <path d="M133 174Q88 148 48 164Q90 237 133 174" fill="url(#@ear)"/><path d="M121 178Q83 166 53 168Q90 152 121 178" fill="#732e74"/></g>`;
    const foot = `<path d="M175 424L172 493Q142 501 150 525Q170 538 219 525L223 427Z" fill="url(#@face)" stroke="#1c103c" stroke-width="7"/>
      <path d="M173 490Q201 484 218 496L217 522Q184 532 151 524Q150 508 173 490" fill="#14112e"/>
      <path d="M162 511Q172 497 194 501" fill="none" stroke="#63588e" stroke-width="6" stroke-linecap="round"/>`;
    const arm = ([x,y],side) => {
      const a=250+side*87, c=a+side*42;
      const path=`M${a} 337Q${c} ${y>320?409:338} ${x} ${y}`;
      return `<g class="arm arm${side}">
        <path d="${path}" stroke="#150d36" stroke-width="50" stroke-linecap="round" fill="none"/>
        <path d="${path}" stroke="url(#@suit)" stroke-width="40" stroke-linecap="round" fill="none"/>
        <g transform="translate(${x} ${y}) rotate(${Math.atan2(y-(y>320?409:338),x-c)*180/Math.PI+90})">
          <rect x="-24" y="12" width="48" height="19" rx="6" fill="url(#@white)" stroke="#281856" stroke-width="4"/>
          <path d="M-22 15Q-40-17-23-33Q-14-39-5-35L0-21L6-36Q17-40 25-32Q38-12 21 15Q0 22-22 15Z" stroke="#130b2e" stroke-width="6" fill="url(#@face)"/>
          <path d="M-21-19L-19-24M15-27L19-21" stroke="#a9a2d9" stroke-width="5" stroke-linecap="round"/>
        </g></g>`;
    };
    const curl = (x,y,r) => `<g transform="translate(${x} ${y}) scale(${r/50})">
      <circle r="50" fill="url(#@curl)"/><path d="M-39-10Q-31-43 3-40" fill="none" stroke="#fddaff" opacity=".66" stroke-width="6" stroke-linecap="round"/></g>`;
    const bow = '<path d="M248 324Q184 277 188 320L191 345Q194 366 248 334Z" stroke="#662160" stroke-width="5" fill="url(#@gold)"/><path d="M241 329L204 320L213 333Z" fill="#c55a1c"/>';
    const mouth = is('think','wait') ? `<path d="M220 258Q247 ${is('think')?247:282} 273 252" fill="none" stroke="#170e30" stroke-width="7" stroke-linecap="round"/>` :
      is('surprise') ? '<ellipse cx="243" cy="267" rx="19" ry="22" fill="#130c2a"/><ellipse cx="241" cy="278" rx="11" ry="6" fill="#ff75ae"/>' :
      `<path d="M194 246Q242 263 293 239C283 303 212 307 194 246Z" fill="#160c2b" stroke="#160c2b" stroke-width="6" stroke-linejoin="round"/>
      <path d="M197 248Q245 264 290 242L281 257Q243 272 205 261Z" fill="white"/>
      <path d="M222 281Q240 262 267 278Q247 294 222 281" fill="#ff7599"/>`;
    return svg('sheep '+mood,'500 548',`<defs>
      ${radial('face',['#766897','#504576','#332b55','#1c193e'])}
      ${radial('curl',['#e8adff','#b86aff','#873bea','#5420a4'],'.32','.17')}
      ${radial('wool',['#d6a0ff','#9749ff','#6321c4','#350a7f'])}
      ${linear('ear',['#a74599','#ff85b4'])}${linear('white',['#dbd6fb','#fff','#fff','#c8bcf4'])}
      ${linear('iris',['#2950b8','#27eff1'])}${linear('gold',['#fff5b0','#ffcc31','#ff8817'])}
      ${linear('suit',['#63559a','#382c68','#211944','#392e6c'],true)}
      ${linear('metal',['#1d1541','#9d93c7','#353056','#1b1638'],true)}
      <pattern id="@mesh" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="2" fill="#08091c"/></pattern>
      </defs>
      <g class="legs">${foot}<g transform="translate(500 0) scale(-1 1)">${foot}</g></g>
      <path d="M250 269Q113 257 141 438Q158 485 252 462Q362 481 361 433Q384 250 250 269Z" fill="url(#@suit)" stroke="#1d103c" stroke-width="8"/>
      <path d="M185 297L250 427L309 297" fill="url(#@white)"/>
      <path d="M180 294L156 355L186 354L174 374L249 435L202 306M315 292L345 347L313 350L326 369L248 437L294 310" fill="#17132e" stroke="#8f6cd9" stroke-width="3"/>
      <path d="M314 392l10-17 8 6 9-9 5 17" fill="#43fff4"/><circle cx="250" cy="447" r="7" fill="url(#@gold)"/>
      <g transform="rotate(${tilt} 250 200)"><g class="head">
        <path d="M108 160Q73 103 127 78Q133 31 189 42Q226-3 274 30Q328 7 352 54Q406 61 395 119Q437 162 390 204Q412 268 348 272Q326 318 264 297Q212 325 169 288Q100 295 106 233Q67 201 108 160" fill="url(#@wool)" stroke="#260d59" stroke-width="8"/>
        ${[[143,235,49],[192,264,43],[352,231,51],[306,258,54],[369,174,48],[124,162,43]].map(v=>curl(...v)).join('')}
        <g transform="rotate(${-ears} 146 160)">${ear}</g><g transform="translate(508 0) scale(-1 1) rotate(${-ears} 146 160)">${ear}</g>
        <path d="M136 167C137 76 331 46 357 159Q371 221 321 272Q301 305 244 305Q192 305 169 270Q123 222 136 167" fill="url(#@face)" stroke="#27144c" stroke-width="6"/>
        <ellipse cx="242" cy="248" rx="83" ry="56" fill="url(#@face)" opacity=".55"/>
        ${eye(194,-1)}${eye(287,1)}
        <path d="M222 230C220 218 260 219 259 229Q241 254 222 230" fill="#130e2f"/>
        <path d="M229 227l11-1" stroke="#998bb9" stroke-width="3" stroke-linecap="round"/>
        ${mouth}
        ${[[356,112,44],[139,112,44],[172,84,48],[315,79,53],[230,69,55],[272,77,46],[209,88,42]].map(v=>curl(...v)).join('')}
        <path d="M190 99C179 69 227 53 236 84Q241 106 217 107Q200 107 208 92" fill="none" stroke="#d4a0ff" stroke-width="7" stroke-linecap="round"/>
        ${is('win')?'<path d="M193 65L165 6L225 34L255 0L285 33L345 5L316 67Z" stroke="#a14a25" stroke-width="5" fill="url(#@gold)"/>'+star(251,43,15):''}
      </g></g>
      ${bow}<g transform="translate(500 0) scale(-1 1)">${bow}</g>
      <rect x="233" y="311" width="34" height="36" rx="12" fill="url(#@gold)" stroke="#9c4627" stroke-width="4"/>
      ${is('welcome')?`<g transform="translate(108 307) rotate(-23)">
        <path d="M-21-60H21L15 63Q0 74-15 63Z" fill="url(#@metal)" stroke="#100c30" stroke-width="6"/>
        <circle cy="-85" r="41" fill="url(#@white)" stroke="#191334" stroke-width="6"/><circle cy="-85" r="39" fill="url(#@mesh)"/>
        <path d="M-40-83H40" stroke="#241947" stroke-width="8"/><path d="M-21-45H21" stroke="#25ffec" stroke-width="8"/></g>`:''}
      ${arm(right,1)}${arm(left,-1)}
      ${is('welcome','win','clap')?star(40,306,14,'#ffec82')+star(445,117,18,'#ffda56')+star(475,92,7)+star(105,50,10):''}
    `,name+' – lila bárány');
  }

  function stage() {
    const lights = [86,138,196,395,461,735,865,1139,1205,1404,1462,1514].map((x,i)=>{
      const y=26 + Math.pow((x-800)/730,2)*89;
      const color=['#79ffff','#bca6ff','#e1b4ff'][i%3];
      const angle=(x<800?-1:1)*[14,34,47,25,-20,38,38,-20,25,47,34,14][i];
      return `<g transform="translate(${x} ${y}) rotate(${angle})" color="${color}">
        <path class="beam" d="M-10 4L-152 670H152L10 4Z" fill="url(#@ray)" style="animation-delay:-${i*1.35}s"/>
        <ellipse rx="68" ry="40" fill="url(#@flare)"/>
        <ellipse rx="22" ry="9" fill="currentColor"/><ellipse rx="17" ry="6" fill="white"/>
      </g>`;
    }).join('');
    const side=`<path d="M0 179L302 222V628L0 694Z" fill="url(#@dots)"/>
      <path d="M0 153L302 211M0 689L317 624" fill="none" stroke="#984aff" stroke-width="4"/>
      <g transform="skewY(-7)" fill="#b887ff">${Array.from({length:16},(_,i)=>`<rect x="${i*20}" y="664" width="9" height="6" rx="3"/>`).join('')}</g>
      <path d="M0 715L388 633M0 736L388 647" stroke="#7b48fb" stroke-width="8"/>
      <path d="M0 715L388 633" stroke="#a9faff" stroke-width="3"/>`;
    const wave=Array.from({length:13},(_,i)=>`<path d="M-30 ${400+i*11}C170 ${550-i*15} 260 271 487 457S765 ${518+i*9} 1000 425S1330 ${300+i*13} 1440 421T1650 ${379+i*12}" stroke="url(#@spectrum)" opacity="${i===4?.9:.34}" stroke-width="${i===4?4:1.6}"/>`).join('');
    const el=svg('studio','1600 900',`<defs>
      ${radial('wall',['#7436dc','#391391','#140945','#080826'],'.64','.53')}
      ${linear('floor',['#241065','#381092','#100b3c','#080721'])}
      ${linear('spectrum',['#00f5ff','#883eff','#ac4bff','#16faff','#7f6dff'],true)}
      <linearGradient id="@ray" x2="0" y2="1"><stop stop-color="#f9f6ff" stop-opacity=".42"/><stop offset=".25" stop-color="#acaaff" stop-opacity=".17"/><stop offset="1" stop-color="#9591fc" stop-opacity="0"/></linearGradient>
      <radialGradient id="@flare"><stop stop-color="white"/><stop offset=".25" stop-color="#957aff" stop-opacity=".8"/><stop offset="1" stop-color="#904eff" stop-opacity="0"/></radialGradient>
      <pattern id="@dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.6" fill="#9465ff" opacity=".53"/></pattern>
      </defs>
      <rect width="1600" height="900" fill="url(#@wall)"/>
      <rect y="170" width="1600" height="470" fill="url(#@dots)" opacity=".34"/>
      <path d="M0 900V685Q800 528 1600 685V900" fill="url(#@floor)"/>
      <g fill="none" stroke="#8160ff" opacity=".29">
        ${Array.from({length:21},(_,i)=>`<path d="M800 556L${i*260-1800} 910"/>`).join('')}
        ${[0,21,57,120,222].map(n=>`<path d="M0 ${685+n}q800 -157 1600 0"/>`).join('')}
      </g>
      <path d="M0 704Q800 500 1600 704" fill="none" stroke="#a448ff" stroke-width="6"/>
      ${side}<g transform="translate(1600) scale(-1 1)">${side}</g>
      <g class="waves" fill="none">${wave}</g>
      <path d="M-35 142Q800 -119 1635 142V-30H-35Z" stroke="#351f7c" fill="#080721" stroke-width="38"/>
      <path d="M-35 139Q800 -125 1635 139" stroke="#9469ff" fill="none" stroke-width="3"/>
      ${lights}
      ${Array.from({length:68},(_,i)=>`<circle cx="${(i*571)%1600}" cy="${136+(i*137)%479}" r="${1+i%3*.65}" opacity=".66" fill="${i%2?'#ccafff':'#65eaff'}"/>`).join('')}
      `);
    el.setAttribute('preserveAspectRatio','none');
    return el;
  }

  const podium = () => svg('podium','700 200',`<defs>
    ${linear('edge',['#421996','#171342','#6734c0','#111140','#421996'],true)}
    ${radial('disc',['#ab85ff','#5838c6','#271065'],'.5','.74')}
    </defs>
    <ellipse cx="350" cy="123" rx="340" ry="72" fill="#080426"/>
    <path d="M10 80v38a340 70 0 0 0 680 0V80" fill="url(#@edge)" stroke="#ae54ff" stroke-width="5"/>
    <ellipse cx="350" cy="88" rx="340" ry="71" fill="#0c093f" stroke="#26ebff" stroke-width="9"/>
    <ellipse cx="350" cy="81" rx="339" ry="70" fill="url(#@disc)" stroke="#daffff" stroke-width="4"/>
    <ellipse cx="350" cy="78" rx="309" ry="60" fill="none" stroke="#a98aff" stroke-width="3"/>
    <ellipse cx="350" cy="82" rx="170" ry="25" fill="#200852" opacity=".76"/>
    ${star(139,139,14)}${star(613,126,9)}`);
  return {name,bandi,icon,logo,stage,podium};
})();
