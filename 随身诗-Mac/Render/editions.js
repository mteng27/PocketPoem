// Typesetting measurements are in percent of the print width. Every edition
// has its own line boxes, rather than one quote box in different colours.
export const editions=[
  {
    name:'琥珀·此刻', layout:'amber', paper:0,
    text:'过你自己的生活，\n别被它操纵。', date:'03-27', by:'费尔南多·佩索阿',
    en:"Live your own life, don't be\nmanipulated by it.",
    note:'记得，\n那是你自己的生活。', rim:'#201711', print:'#ff9a46',
    rows:[[4.3,5.2,92.7,14.4],[4.3,33.3,70.1,14.4]],
    foot:[4.4,75.1,49,2.9],english:[4.4,82.1,48,2.56],stamp:[66,79,29.9,7.4]
  },
  {
    name:'群青·出发',layout:'blue',paper:1,tall:true,
    text:'出发，\n去海边\n等一场\n日落。',date:'07-10',by:'随身诗',
    en:'OFF TO THE SEA\nTO WAIT FOR\nTHE SETTING SUN.',
    note:'一直往前走，\n直到听见海。', rim:'#113591', print:'#fff8e7',
    rows:[[10,6.9,54,23.2],[6,24.5,89,26.4],[5,54,87,26.7],[25,73.3,71,26]],
    foot:[6,46.8,34,4.2],english:[65,7.7,31,2.96],stamp:[63,47,31,7.5]
  },
  {
    name:'冰川·休息',layout:'ice',paper:2,
    text:'允许自己，\n偶尔无所事事。',date:'04-30',by:'随身诗',
    en:'SOMETIMES IT IS OKAY\nTO DO NOTHING AT ALL.',
    note:'发呆的下午，\n也值得被记住。',rim:'#9dd5f6',print:'#1a4e77',
    rows:[[4.8,7.2,65,13.9],[6.6,33,91,13.9]],
    foot:[4.8,83,34,3.4],english:[64,61,32,2.26],stamp:[63,80,33,7.5]
  },
  {
    name:'花信·慢慢',layout:'bloom',paper:3,tall:true,
    text:'慢一点，\n再慢一点。\n等一等\n自己。',date:'03-13',by:'随身诗',
    en:'SLOW DOWN, A LITTLE MORE.\nGIVE YOURSELF A MOMENT\nTO CATCH UP.',
    note:'路边那棵树，\n今天开花了。',rim:'#f0c8b9',print:'#db353e',
    rows:[[6,14.7,76,20.1],[6,29.8,92,20.2],[6,62,53,15],[6,72,93,34]],
    foot:[6.4,50,36,3.7],english:[6.6,5.4,76,3.1],stamp:[57.5,48,36.4,8.6]
  },
  {
    name:'青柠·晴天',layout:'lime',paper:4,
    text:'今天，\n我只想晒太阳。',date:'08-25',by:'随身诗',
    en:'ALL I WANT TODAY\nIS TO SIT IN THE SUN.',
    note:'把椅子挪到\n有阳光的地方。',rim:'#ccde59',print:'#1442ac',
    rows:[[4.4,19,39,13.6],[4.5,45.5,92,13.6]],
    foot:[4.8,84,34,2.75],english:[4.8,8,47,2.2],stamp:[68,7,27,6.5]
  },
  {
    name:'夜航·星河',layout:'night',paper:5,tall:true,
    text:'醉后不知\n天在水，\n满船清梦\n压星河。',date:'10-27',by:'唐温如',
    en:'A BOAT FULL OF CLEAR DREAMS\nWEIGHS ON THE RIVER OF STARS.',
    note:'今晚，\n做一个关于\n星河的梦。',rim:'#101526',print:'#91e8f4',
    rows:[[6,20,77,20.2],[34,34,64,20.2],[6,50,77,20.2],[26,64,72,23.5]],
    foot:[6,88,35,4.1],english:[6,7,85,3.68],stamp:[44,85.2,51,11.7]
  }
];
export const themes=[
  {ink:'#0c090b',shade:'#592508',body:'#c16a03',light:'#ffb92c',spark:'#fff6a4',shift:'#7fffb5'},
  {ink:'#102084',shade:'#164bcd',body:'#2a60df',light:'#629eff',spark:'#ebfbff',shift:'#ffbfff'},
  {ink:'#d8f3ff',shade:'#d9f3ff',body:'#62b8ec',light:'#a9edff',spark:'#ffffff',shift:'#fff2a0'},
  {ink:'#fff4e7',shade:'#ffdecf',body:'#efab90',light:'#ffd6b7',spark:'#fff9eb',shift:'#bde3f3'},
  {ink:'#dced68',shade:'#d6ec70',body:'#9fb332',light:'#c5e866',spark:'#feffd2',shift:'#faffff'},
  {ink:'#04091b',shade:'#071631',body:'#0c476d',light:'#29aabd',spark:'#e2fdfc',shift:'#d3baff'}
];
