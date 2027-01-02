'use strict';
// The same short readings as on the test and in the result email. The account
// stores only scale totals, so never reconstruct answers or result codes.
function freeReading(M,T,row,copy){
 const x=M.clean(row);
 if(!x)throw Error('Missing result');
 const {kind:k,v}=x;
 const rank=M.rank(v),[i,j]=rank;
 const unit={disc:T.diff,bf:T.percentiles,tp:T.percentiles,career:T.scales,at:T.means}[k];
 const values=v.map((n,a)=>({
   label:M.names[k][a],value:k==='at'?M.mean(n):String(n),
   ratio:k==='at'?(n-100)/400:k==='career'?n/20:k==='disc'?(n+24)/48:n/100
 }));
 let title='',intro='',note='',sections=[];
 if(k==='disc'){
   // Keep ambiguous or flat scores neutral, as in the account.
   if(v[i]<=2||v[i]===v[j]){
     title=T.mixed;
     intro=v[i]<=2?copy.flat:v.map((n,a)=>n===v[i]?M.names.disc[a]:'').filter(Boolean).join(' · ');
     sections=v.map((n,a)=>[M.names.disc[a],copy.styles['DISC'[a]].traits.join(' · ')]);
   }else{
     const primary='DISC'[i],secondary=v[j]>=Math.max(3,Math.round(v[i]*.4))?'DISC'[j]:'';
     const key=primary+secondary,profile=copy.profiles[key],style=copy.styles[primary];
     title=key+' · '+profile.name;
     intro=profile.summary;
     sections=[[copy.strengths,...style.strengths],[copy.growth,...style.growth]];
   }
 }else if(k==='bf'){
   const scores=v.slice(0,5);
   const main=scores.reduce((a,n,b)=>Math.abs(n-50)>Math.abs(scores[a]-50)?b:a,0);
   title=M.names.bf[main]+' · '+M.level(scores[main]);
   intro=copy.bf.readings[main][scores[main]<=35?'L':scores[main]>=65?'H':'M'];
   note=copy.bf.note;
 }else if(k==='career'){
   title=M.summary(x);
   intro=copy.career.note;
   // Never arbitrarily break a tie at the third position.
   const cutoff=Math.max(10,v[rank[3]]);
   sections=rank.filter(a=>v[a]>cutoff).map(a=>[M.names.career[a],copy.career.readings[a]]);
 }else{
   // Attachment means are stored in hundredths. The endpoints 2.50 and 3.50
   // belong to the middle band, unlike the BFAS percentile cutoffs.
   const band=k==='at'?n=>n<250?'L':n>350?'H':'M':n=>n<=35?'L':n>=65?'H':'M';
   const key=v.map(band).join('');
   [title,intro]=copy[k].profiles[key];
   note=copy[k].note;
   sections=k==='tp'?[copy.temperament[key]]:[[copy.today,copy.attachment[key].example,copy.attachment[key].practice]];
 }
 return {kind:k,title,intro,note,sections,values,unit,name:M.titles[k],derived:row.derived?T.derived:''};
}

// One A4 page. Use the same local fonts and script shaping as the account.
// The PDF carries a selectable Unicode text layer alongside the 216 dpi image.
async function portraitPdf(report,T,date){
 const canvas=document.createElement('canvas'),W=595,H=842,pad=40,width=W-pad*2;
 canvas.width=W*3;canvas.height=H*3;
 const ctx=canvas.getContext('2d',{alpha:false}),rtl=document.documentElement.dir==='rtl';
 const font=getComputedStyle(document.body).fontFamily;
 const ink='#18264b',blue='#2456cd',muted='#4d6084',line='#dce6f6',pale='#f1f6ff';
 const colors=['#d75449','#bd7b12','#16856d','#416bd3'];
 const text=[],r=report;
 // Prefer the page fonts, but allow local fallbacks if font downloads are blocked.
 const sample=r.name+r.title+r.intro+r.values.map(row=>row.label).join('');
 await Promise.allSettled([400,500,600].map(w=>document.fonts.load(w+' 12px '+font,sample)));
 ctx.scale(3,3);
 ctx.direction=rtl?'rtl':'ltr';
 function box(x,y,w,h,color){
   ctx.fillStyle=color;ctx.fillRect(rtl?W-x-w:x,y,w,h);
 }
 function page(scale,draw){
   let y=0;
   function write(str,x,baseline,size,weight,color,end=false,limit=width){
     ctx.direction=rtl&&!/^(disc-test\.org|[0-9+−-])/.test(str)?'rtl':'ltr';
     ctx.font=weight+' '+size+'px '+font;
     const w=Math.min(limit,ctx.measureText(str).width);
     if(!draw)return;
     const left=(rtl?W-x:x)-(rtl!==end?w:0);
     ctx.fillStyle=color;ctx.textAlign='left';ctx.fillText(str,left,baseline,limit);
     text.push({str,x:left,y:baseline,w,size});
   }
   function para(str,size=12,weight=400,color=ink,indent=0){
     if(!str)return;
     ctx.direction=rtl?'rtl':'ltr';
     size*=scale;
     ctx.font=weight+' '+size+'px '+font;
     const max=width-indent;
     const add=s=>{write(s.trim(),pad+indent,y+size,size,weight,color,false,max);y+=size*1.48};
     let current='';
     // Retain word spacing and allow line breaks between CJK characters.
     for(const token of str.trim().split(/(\s+|[\u3000-\u9fff\uf900-\ufaff])/u)){
       if(!token)continue;
       if(current&&ctx.measureText(current+token).width>max&&!/^[、。，！？：）」』]/.test(token)){
         add(current);current='';
       }
       if(current||token.trim())current+=token;
     }
     if(current.trim())add(current);
   }
   if(draw){
     box(0,0,W,H,'white');box(0,0,W,6,blue);
     [10,16,12,20].forEach((h,i)=>box(pad+i*6,48-h,4,h,colors[i]));
     write('disc-test.org',pad+32,47,13,600,ink);
     // Arabic date formatters insert bidi controls around separators.
     write(date.replace(/[\u061c\u200e\u200f]/g,''),W-pad,47,11,400,muted,true);
     box(pad,64,width,1,line);
   }
   y=85;
   para(r.name,26,600);
   if(r.derived)para(r.derived,10,400,muted);
   y+=8*scale;
   para(r.title,16,600,blue);y+=6*scale;
   para(r.intro);y+=20*scale;
   para(r.unit,10.5,600,muted);y+=6*scale;
   const isDisc=r.kind==='disc',isBF=r.kind==='bf';
   const rowH=(isBF?25:35)*scale;
   r.values.forEach(({label,value,ratio},i)=>{
     if(isBF&&i===5)y+=9*scale;
     if(draw){
       const color=isDisc?colors[i]:isBF&&i>=5?'#7594d8':blue;
       const start=pad+width*.52,len=width*.35,zero=isDisc?0.5:0;
       const mid=y+rowH/2;
       box(pad,y,width,rowH,i%2?'#f8faff':pale);
       write(label,pad+10,mid+4*scale,11*scale,500,ink,false,start-pad-18);
       box(start,mid-3,len,6,line);
       box(start+Math.min(zero,ratio)*len,mid-3,Math.abs(ratio-zero)*len,6,color);
       if(isDisc)box(start+len*.5-.5,mid-5,1,10,muted);
       write(value,W-pad-10,mid+4*scale,11.5*scale,600,ink,true,48);
     }
     y+=rowH;
   });
   for(const [heading,...lines] of r.sections){
     y+=17*scale;para(heading,13,600,blue);
     for(const content of lines){
       y+=4*scale;
       if(isDisc&&lines.length>1){
         if(draw)box(pad,y+7*scale,4,4,blue);
         para(content,11.5,400,ink,12);
       }else para(content,11.5);
     }
   }
   if(r.note){y+=15*scale;para(r.note,10.5,400,muted)}
   if(draw){
     box(pad,H-56,width,1,line);
     write('disc-test.org/'+(T.lang==='en'?'':T.lang+'/')+'portrait/',pad,H-32,10,500,blue);
     write('1 / 1',W-pad,H-32,10,400,muted,true);
   }
   return y;
 }
 let scale=1;
 while(page(scale,false)>H-75&&scale>.72)scale-=.025;
 if(page(scale,true)>H-65)throw Error('Report overflow');
 const photo=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
 if(photo?.type!=='image/jpeg')throw Error('PDF image failed');
 const pdf=singlePage(photo,canvas.width,canvas.height,W,H,text,T.lang);
 canvas.width=canvas.height=0;
 return pdf;
}

// Binary streams use byte offsets, independent of the language in the document.
function singlePage(photo,px,py,w,h,text,lang){
 const utf16=str=>'FEFF'+str.split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
 const chunks=[],offsets=[0],encoder=new TextEncoder();
 let size=0;
 const append=data=>{
   const part=typeof data==='string'?encoder.encode(data):data;
   chunks.push(part);size+=part.size??part.byteLength;
 };
 const object=(body,stream)=>{
   offsets.push(size);append((offsets.length-1)+' 0 obj\n');
   if(stream){
     append('<< '+body+' /Length '+(stream.size??stream.byteLength)+' >>\nstream\n');
     append(stream);append('\nendstream');
   }else append(body);
   append('\nendobj\n');
 };
 const instructions=['q '+w+' 0 0 '+h+' 0 0 cm /PageImage Do Q','BT 3 Tr'];
 for(const run of text){
   const {str,x,y,size:pt}=run;
   // ActualText preserves the original reading order, including Arabic and CJK.
   instructions.push('/Span << /ActualText <'+utf16(str)+'> >> BDC',
     '/F '+pt.toFixed(2)+' Tf '+(run.w/(pt*.556)).toFixed(3)+' 0 0 1 '+x.toFixed(2)+' '+(h-y).toFixed(2)+' Tm (0) Tj EMC');
 }
 instructions.push('ET');
 append('%PDF-1.7\n');
 object('<< /Type /Catalog /Pages 2 0 R /Lang ('+lang+') >>');
 object('<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
 object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /PageImage 4 0 R >> /Font << /F 6 0 R >> >> /Contents 5 0 R >>');
 object('/Type /XObject /Subtype /Image /Width '+px+' /Height '+py+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',photo);
 object('',encoder.encode(instructions.join('\n')));
 object('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
 const start=size;
 append('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 for(const offset of offsets.slice(1))append(String(offset).padStart(10,'0')+' 00000 n \n');
 append('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}

const copy={"profiles":{"D":{"name":"Realizador","summary":"Você vai direto ao objetivo, e rápido: toma a iniciativa, decide sem longas discussões e não teme resistência. Para você, é importante ter a situação sob controle e ver resultados mensuráveis."},"I":{"name":"Inspirador","summary":"Você faz contatos com facilidade e sabe conquistar a adesão das pessoas com seu entusiasmo e sua maneira de falar. Valoriza o reconhecimento e o convívio com os outros. Formalidades e rotina logo cansam você."},"S":{"name":"Pilar","summary":"Você cria estabilidade: cumpre o que promete, leva o que começou até o fim, apoia as pessoas e suaviza conflitos. Para você, são importantes a previsibilidade, a confiança e o tempo para se acostumar às mudanças."},"C":{"name":"Analista","summary":"Você se baseia em fatos e critérios claros. Antes de decidir, confere os dados, analisa a situação e faz planos. Para você, fazer um bom trabalho é mais importante do que terminar rápido ou causar uma boa impressão."},"DI":{"name":"Pioneiro","summary":"Com garra e carisma, você avança rápido em direção à meta e leva os outros junto. Seu entusiasmo ajuda a convencer as pessoas. Você decide na hora, mas às vezes deixa passar detalhes e assume riscos por falta de cautela."},"DC":{"name":"Estrategista","summary":"Você exige qualidade tanto no próprio trabalho quanto no dos outros. Percebe como as partes de um problema se relacionam e busca bons motivos para tomar uma decisão. Tem facilidade com tarefas complexas, mas seu rigor pode passar uma impressão de frieza ou de crítica excessiva."},"DS":{"name":"Pragmático","summary":"Persistência e confiabilidade: você segue firme rumo ao objetivo, mas sem alarde, e leva o que começou até o fim. Valoriza autonomia e estabilidade ao mesmo tempo, uma combinação rara."},"ID":{"name":"Motivador","summary":"Você toma a iniciativa com facilidade e sabe transmitir seu entusiasmo pelas ideias. Consegue mobilizar as pessoas em torno de uma meta, mas pode assumir mais do que dá conta e subestimar o tempo que os detalhes exigem."},"IS":{"name":"Mentor","summary":"Com seu jeito acolhedor, você conquista as pessoas, oferece apoio e une a equipe. Como valoriza as relações e o clima do grupo, pode ter dificuldade para lidar com conflitos e cobranças mais firmes."},"IC":{"name":"Comunicador","summary":"Eloquência e precisão: você sabe apresentar de forma convincente uma posição bem pensada. Combina sociabilidade com atenção aos fatos, mas pode oscilar entre espontaneidade e cautela."},"SI":{"name":"Diplomata","summary":"Calma e cordialidade: você cria um clima de confiança, suaviza as arestas e apoia a equipe. Dizer “não” e defender uma decisão impopular é difícil para você."},"SC":{"name":"Especialista","summary":"Confiabilidade e cuidado: você trabalha com método, segue as regras e leva as coisas até o fim, sem pressa. Valoriza estabilidade e expectativas claras, enquanto mudanças bruscas e pressão são difíceis para você."},"SD":{"name":"Construtor","summary":"Você leva o que começa até o fim, com calma e firmeza, sem se perder em discussões desnecessárias. As pessoas sabem que podem contar com você ao longo do tempo, embora às vezes confundam sua persistência com teimosia."},"CD":{"name":"Perfeccionista","summary":"Você tem um alto padrão de exigência e cobra precisão tanto de si quanto dos outros. Percebe os erros rapidamente e não hesita em apontá-los. Destaca-se em tarefas complexas que exigem conhecimento técnico, mas às vezes exagera no rigor e se fecha demais."},"CS":{"name":"Metódico","summary":"Você trabalha com cuidado e constância, confere os detalhes e usa métodos que já deram certo. As pessoas confiam no seu conhecimento, mas pode ser difícil para você lidar com incertezas e mudanças rápidas."},"CI":{"name":"Consultor","summary":"Você sabe analisar um assunto a fundo e explicá-lo de forma simples. Combina cautela ao tirar conclusões com facilidade para conversar. Às vezes, fica em dúvida entre apresentar o que descobriu ou conferir tudo mais uma vez."}},"styles":{"D":{"strengths":["Você toma decisões com rapidez e assume a responsabilidade por elas","Você não perde o rumo em uma crise e age quando os outros hesitam","Você estabelece metas ambiciosas e as alcança","Você fala de forma direta, sem meias-palavras"],"growth":["Impaciência com quem trabalha mais devagar ou com mais cautela","Tendência a impor a decisão sem ouvir alternativas","Rispidez na comunicação, que os outros sentem como pressão"],"traits":["Direto(a)","Decidido(a)","Focado(a) em resultados","Independente","Exigente"]},"I":{"strengths":["Você cria vínculos com facilidade e conquista a simpatia das pessoas","Você inspira e motiva a equipe","Você gera ideias e enxerga oportunidades onde os outros veem problemas","Você mantém o otimismo em situações difíceis"],"growth":["Promessas feitas no calor da emoção que depois são difíceis de cumprir","Pouca atenção a detalhes e prazos","Tendência a falar mais do que ouvir"],"traits":["Sociável","Otimista","Expressivo(a)","Persuasivo(a)","Espontâneo(a)"]},"S":{"strengths":["As pessoas podem contar com você no longo prazo","Você sabe ouvir e apoiar os outros","Você trabalha com paciência e método","Você une a equipe e apazigua os conflitos"],"growth":["Resistência a mudanças, mesmo às que trazem benefícios","Dificuldade de dizer não e de defender a própria posição","Deixar de dizer que discorda para evitar conflitos"],"traits":["Paciente","Confiável","Calmo(a)","Atento(a) às pessoas","Constante"]},"C":{"strengths":["Alta qualidade do trabalho e atenção aos detalhes","Lógica e objetividade nas avaliações","Capacidade de prever riscos e planejar","Disciplina e respeito aos acordos"],"growth":["Dificuldade para cumprir prazos por querer deixar tudo perfeito","Crítica excessiva a si e aos outros","Mergulhar na análise em vez de agir"],"traits":["Preciso(a)","Analítico(a)","Cauteloso(a)","Sistemático(a)","Reservado(a)"]}},"flat":"Perfil equilibrado: nenhum estilo se destaca com força. Em geral, isso indica flexibilidade de comportamento, mas às vezes revela insegurança nas respostas. O estilo predominante foi definido pelo valor mais alto.","strengths":"Pontos fortes","growth":"Áreas de desenvolvimento","bf":{"kind":"traits","name":"Big Five","labels":["Abertura à experiência","Conscienciosidade","Extroversão","Amabilidade","Neuroticismo"],"min":1,"max":99,"percentile":true,"note":"Cada traço recebe um número de 1 a 99: quantas pessoas em cada 100 têm pontuação menor que a sua. O 50 fica exatamente no meio. Pontuação alta não é melhor que baixa, nem o contrário: cada extremo tem seus pontos fortes e seus riscos.","readings":[{"L":"Você valoriza soluções práticas, claras e de eficácia comprovada. Ideias abstratas e experimentos atraem seu interesse quando levam a algo concreto. As pessoas podem contar com você quando a situação pede bom senso e estabilidade.","M":"Você se abre a novas experiências quando elas fazem sentido. Dependendo da situação, pode mergulhar em uma ideia ou em um livro ou preferir seguir um método que já deu certo.","H":"O novo desperta seu interesse: ideias, livros, lugares, pontos de vista incomuns. Você percebe conexões com facilidade, gosta de entender como as coisas funcionam e valoriza a beleza. A rotina e o “sempre foi assim” cansam você rápido — no trabalho, você precisa de espaço para explorar."},{"L":"Você se adapta ao momento, muda de planos com facilidade e prefere evitar regras rígidas. Isso ajuda na hora de improvisar, mas cumprir prazos, manter uma rotina e cuidar dos detalhes pode exigir mais esforço. Lembretes e pequenas regras que você define para si podem ajudar.","M":"Você se organiza quando a tarefa é importante e se permite mais flexibilidade nas demais situações. Faz planos, mas sabe adaptá-los quando precisa.","H":"Você cumpre o que promete, planeja e termina o que começa. Ter as tarefas em ordem é natural para você, e as pessoas contam com isso. O outro lado: é difícil relaxar e abrir mão do controle, e o descuido dos outros pode irritar bastante."},{"L":"Você poupa energia: prefere um círculo pequeno, conversas profundas e tempo só seu. Não busca o centro das atenções nem tem pressa de tomar a palavra — em compensação, pensa antes de falar.","M":"Você se sente bem tanto em grupo quanto em momentos só seus. Pode conduzir a conversa ou ouvir — depende da situação e das pessoas.","H":"O convívio com outras pessoas e os eventos dão energia a você. É fácil conhecer gente nova, puxar conversa e tomar a iniciativa. Passar muito tempo em silêncio e sem companhia pode cansar. Vale dar espaço também a quem costuma falar menos."},{"L":"Você tem opiniões próprias e as expressa com franqueza, mesmo quando os outros discordam. Numa discussão, prefere resolver o problema a amenizar as divergências. Isso ajuda em negociações e decisões difíceis, mas sua franqueza pode soar dura.","M":"Você leva em conta as necessidades dos outros e sabe defender seu ponto de vista. Ajuda de boa vontade sem deixar suas próprias necessidades de lado.","H":"Você valoriza os relacionamentos, procura entender o que os outros sentem e gosta de ajudar. Busca pontos em comum e evita tratar as pessoas com rispidez. É fácil trabalhar com você. Às vezes, pode acabar cedendo quando valeria a pena defender sua posição."},{"L":"Você tem estabilidade emocional: lida com a pressão com calma, raramente se preocupa e se recupera rápido. O outro lado: pode subestimar um risco real ou o que os outros estão sentindo.","M":"Você reage ao estresse como a maioria das pessoas: pode se preocupar e sentir raiva, mas em geral recupera o equilíbrio rápido.","H":"Você sente o estresse com intensidade. Costuma se preocupar, duvidar de si e levar tempo para se recuperar dos contratempos. Essa sensibilidade ajuda a perceber riscos cedo, mas consome energia. Vale descobrir o que ajuda você a recuperar as forças e com quem pode contar nesses momentos."}]},"career":{"kind":"interest","name":"Teste vocacional","labels":["Atividades práticas","Pesquisa","Criatividade","Ajuda ao próximo","Empreendedorismo","Organização"],"max":20,"note":"Em cada uma das seis áreas, somamos as notas de cinco atividades, de 0 a 4 pontos cada. Quanto maior a soma, maior o seu interesse. O teste não mede suas habilidades.","readings":["Você gosta de ver o resultado concreto do seu trabalho. Procure tarefas em que possa montar, testar e aperfeiçoar algo com as próprias mãos.","Você se interessa por perguntas que ainda não têm uma resposta clara. Talvez goste de trabalhos em que possa comparar fatos e testar explicações.","Você gosta de encontrar sua própria maneira de expressar uma ideia. Procure tarefas em que possa propor várias soluções e desenvolver a melhor delas até o fim.","Para você, é importante ver que alguém entendeu uma ideia ou aprendeu algo novo com a sua ajuda. Procure atividades em que possa acompanhar de perto a reação da pessoa.","Você gosta de convencer as pessoas e tomar decisões. Procure funções em que possa conversar com parceiros com frequência e conseguir apoio para suas ideias.","Você gosta de organizar informações dispersas de modo que façam sentido. Procure tarefas em que o resultado dependa da precisão, da organização e da atenção aos detalhes."]},"tp":{"kind":"pair","name":"Teste de temperamento","labels":["Extroversão","Estabilidade emocional"],"min":1,"max":99,"percentile":true,"note":"A pontuação indica, aproximadamente, quantas pessoas em cada 100 do grupo de referência teriam um resultado menor que o seu.","profiles":{"HH":["Sanguíneo","Você costuma animar a conversa e se adaptar rápido a uma mudança de planos."],"HL":["Colérico","Você tende a assumir a liderança e a reagir com intensidade quando algo atrapalha."],"LH":["Fleumático","Você costuma ouvir antes de falar e mantém a calma quando a rotina muda."],"LL":["Melancólico","Talvez você prefira grupos pequenos e continue pensando numa conversa tensa por bastante tempo."],"MH":["Sanguíneo / Fleumático","Você costuma manter a calma diante de mudanças. Dependendo de quem está por perto, pode puxar conversa ou preferir ouvir."],"ML":["Colérico / Melancólico","Você logo percebe quando o clima fica tenso. Às vezes, conversar ajuda. Outras vezes, você precisa de um tempo a sós."],"HM":["Sanguíneo / Colérico","Você tem facilidade para puxar conversa. Diante de um imprevisto, sua reação depende do que está em jogo."],"LM":["Fleumático / Melancólico","Você costuma ouvir antes de falar. Algumas mudanças quase não afetam você. Em outros casos, você precisa de mais tempo para se adaptar."],"MM":["Sem tipo dominante","Nenhum temperamento predomina. Pense nas situações em que gosta de tomar a iniciativa e naquelas em que prefere observar."]}},"at":{"kind":"pair","attachment":true,"name":"Teste de estilo de apego","labels":["Ansiedade no relacionamento","Evitação da intimidade"],"max":100,"note":"O mapa reflete suas respostas sobre um relacionamento específico. Em outro momento, suas respostas podem mudar. Elas não permitem saber o que seu parceiro sente nem avaliar a compatibilidade do casal.","profiles":{"LL":["Mais próximo do apego seguro","Neste relacionamento, você costuma se sentir próximo do seu parceiro mesmo quando cada um tem seus próprios planos. Pelas suas respostas, parece que você tem facilidade tanto para pedir apoio quanto para aceitá-lo."],"LM":["Pouca ansiedade, distância moderada","Você raramente vê uma pausa na conversa como uma ameaça ao relacionamento. Suas respostas a cada situação ajudam a entender até que ponto você se sente à vontade para falar de assuntos pessoais."],"LH":["Mais próximo do apego evitativo","Você raramente duvida da solidez do relacionamento. Ainda assim, pode sentir certo desconforto ao mostrar o quanto precisa de apoio."],"ML":["Ansiedade moderada e facilidade de aproximação","Pelas suas respostas, parece relativamente fácil falar de assuntos pessoais e aceitar apoio. Fica menos claro até que ponto você sente que é importante para seu parceiro."],"MM":["Ambas as pontuações na faixa média","Nenhuma das duas tendências predomina nas suas respostas. Uma pontuação média pode aparecer se você escolheu muitas vezes a resposta do meio ou se reagiu de formas bem diferentes em cada situação."],"MH":["Ansiedade moderada, alta evitação","Suas respostas sugerem que você tende a guardar o que sente para si. Para entender até que ponto você teme que seu parceiro se afaste, vale a pena observar situações específicas."],"HL":["Mais próximo do apego ansioso","Em geral, você tem facilidade para se aproximar do seu parceiro e aceitar apoio. Quando muda a forma como vocês se comunicam, você pode logo começar a se perguntar se continua sendo tão importante para ele quanto antes."],"HM":["Ansiedade alta, distância moderada","Suas respostas indicam que você se preocupa com frequência com a importância que tem para seu parceiro. Sua disposição para mostrar o que sente é moderada."],"HH":["Mais próximo do apego temeroso-evitativo","Suas respostas mostram duas tendências. Você pode sentir muito receio de que seu parceiro se afaste e, ao mesmo tempo, ter dificuldade para mostrar quanto a proximidade entre vocês é importante para você."]}},"today":"O que tentar hoje","temperament":{"HH":["Assertividade","AS","Antes de aceitar um novo projeto, escolha a tarefa que vai concluir primeiro."],"HL":["Assertividade","AS","Antes de encerrar a discussão, pergunte se alguém vê a questão de outra forma."],"LH":["Assertividade","AS","Envie sua proposta antes da reunião para que a equipe tenha tempo de analisá-la."],"LL":["Assertividade","AS","Peça a pauta e prepare um ponto para apresentar."],"MH":["Assertividade","AS","Depois da próxima reunião, anote quando você falou pela primeira vez, o que queria dizer e se mudou de ideia ao ouvir os colegas."],"ML":["Assertividade","AS","Depois da próxima reunião, anote quando você falou pela primeira vez, o que queria dizer e se mudou de ideia ao ouvir os colegas."],"HM":["Assertividade","AS","Antes de encerrar a discussão, pergunte se alguém vê a questão de outra forma."],"LM":["Assertividade","AS","Envie sua proposta antes da reunião para que a equipe tenha tempo de analisá-la."],"MM":["Assertividade","AS","Depois da próxima reunião, anote quando você falou pela primeira vez, o que queria dizer e se mudou de ideia ao ouvir os colegas."]},"attachment":{"LL":{"example":"Depois de uma briga, você pode continuar com raiva e, mesmo assim, sentir que vocês estão unidos. Talvez por isso seja mais fácil esperar um pouco antes de retomar a conversa.","practice":"Lembre-se do que ajudou vocês a fazer as pazes da última vez. Conte ao seu parceiro o que gostaria de repetir com ele. Dê um exemplo concreto."},"LM":{"example":"Você pode gostar de ter o parceiro ao lado após um dia difícil, embora ainda não queira contar o que aconteceu. Nesse momento, o que é mais agradável: conversar, companhia silenciosa ou tempo sozinho?","practice":"Na próxima vez que tiver uma noite difícil, tente dizer que tipo de apoio seria mais útil naquele momento."},"LH":{"example":"Quando alguém próximo pergunta como você está, sua primeira resposta pode ser “tudo bem”. Depois de responder assim, observe se você realmente quer lidar com o que sente sem companhia.","practice":"Se quiser apoio, faça um pedido simples ao seu parceiro, sem precisar contar tudo de uma vez."},"ML":{"example":"Quando você recebe um simples “ok” em vez da mensagem carinhosa de sempre, pode se perguntar se está tudo bem entre vocês. Nessa hora, sua disposição para conversar pode ajudar.","practice":"Tente começar com uma mudança que você notou, e então faça uma pergunta aberta. Assim o parceiro terá a chance de contar o que está acontecendo."},"MM":{"example":"Compare suas respostas sobre a noite a dois e a pausa após uma briga. É tão fácil falar de assuntos pessoais num momento tranquilo quanto no meio de uma discussão?","practice":"Lembre-se de uma conversa em que foi fácil se abrir. O que exatamente ajudou — o tempo, o lugar, as palavras do parceiro? Tente repetir uma dessas condições."},"MH":{"example":"Depois de uma conversa franca, pode surgir o desejo de se afastar. É útil prestar atenção: você só quer descansar ou também quer saber como o parceiro recebeu o que foi dito.","practice":"Se você precisa de um intervalo, tente indicar quando você mesmo poderá voltar à conversa. Escolha um tempo que realmente lhe seja adequado."},"HL":{"example":"Depois de uma briga, esperar às vezes é mais difícil do que a própria conversa. Enquanto não está claro quando vocês vão se reconciliar, a pausa pode parecer um sinal de que o relacionamento está em perigo.","practice":"Se for difícil esperar, tente combinar com seu parceiro quando vocês vão voltar a conversar. Dá para marcar um horário mesmo que vocês ainda não estejam prontos para falar sobre a briga."},"HM":{"example":"Em uma festa, você pode sentir falta da atenção do seu parceiro. É fácil se perder em suposições e deixar de lado uma pergunta mais simples. O que você gostaria de fazer agora?","practice":"Tente nomear uma necessidade específica para si mesmo. Se você se sentir confortável, sugira um pequeno passo que poderia atendê-la."},"HH":{"example":"Depois de se abrir, às vezes você quer receber uma resposta carinhosa e também passar um tempo a sós. As duas necessidades merecem atenção e podem surgir em momentos diferentes.","practice":"Quando se sentir em segurança, tente dizer que quer manter o contato e explique qual limite é importante para você agora. Os detalhes podem ficar para depois."}}};
export function makePdf(M,T,x,date){return portraitPdf(freeReading(M,T,x,copy),T,date)}