// The first translation is shown on the card. Other translations are accepted during recall.
export const cards = [
 ['ventana','창문','창'],['llave','열쇠','키'],['nube','구름'],['puente','다리','교량'],['reloj','시계'],
 ['cuchara','숟가락','수저','스푼'],['playa','해변','바닷가','해수욕장'],['bosque','숲','삼림'],['espejo','거울'],['silla','의자'],
 ['mesa','탁자','테이블','식탁'],['papel','종이'],['libro','책','서적'],['cama','침대'],['barco','배','선박'],
 ['hoja','잎','잎사귀','나뭇잎','종이'],['pared','벽'],['calle','거리','길','도로'],['bolsa','봉지','가방','봉투'],['taza','잔','컵','찻잔'],
 ['arena','모래'],['vela','양초','초','돛'],['rueda','바퀴'],['isla','섬'],['río','강','하천'],
 ['lluvia','비'],['piedra','돌','돌멩이','바위'],['flor','꽃'],['queso','치즈'],['sal','소금'],
 ['luna','달'],['estrella','별'],['huevo','달걀','계란'],['leche','우유'],['pan','빵'],
 ['pájaro','새'],['gato','고양이'],['perro','개','강아지'],['conejo','토끼'],['mariposa','나비'],
 ['dedo','손가락','발가락'],['mano','손'],['nariz','코'],['ojo','눈'],['boca','입'],
 ['zapato','신발','구두'],['sombrero','모자'],['camisa','셔츠'],['cuerda','밧줄','줄','끈','현'],['campana','종','종소리']
].map(([cue,...answers])=>({id:'es:'+cue,cue,answers}));
export const objects=['종이 클립','빈 유리병','벽돌','수건','고무줄','종이컵','나무젓가락','양말 한 짝','우산','빈 상자','빨래집게','신문지','테니스공','실타래','단추','휴지심','나무 주걱','옷걸이','코르크 마개','얼음 틀','숟가락','종이봉투','노끈','헌 달력'];
