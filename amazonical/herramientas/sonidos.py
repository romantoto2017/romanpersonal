"""Genera los sonidos del juego con ElevenLabs (texto a sonido) y los deja en sonidos/ como MP3 mono.

Uso: ELEVENLABS_API_KEY=... python3 herramientas/sonidos.py [nombre ...]   (sin nombres: los que falten)
Cuesta unos 10 créditos por segundo pedido. Necesita ffmpeg.
"""
import json, os, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

DEST = Path(__file__).resolve().parent.parent / 'sonidos'
URL = os.environ.get('ELEVENLABS_URL', 'https://api.elevenlabs.io') + '/v1/sound-generation?output_format=mp3_44100_128'
CAMPO = ', close clean wildlife field recording, natural outdoor space, no music, no human voice'
S = {  # nombre: (segundos, texto)
    # lechos: largos y sin eventos marcados, para que no se note cuándo vuelven a empezar
    'lecho_dia': (24, 'Quiet Amazon rainforest daytime background, soft steady distant insects and faint far away birds, very even, airy, no foreground events, wildlife field recording'),
    'lecho_noche': (24, 'Amazon rainforest at night background, steady soft crickets, katydids and very distant small frogs, even, dark, no foreground events, wildlife field recording'),
    'hojas': (22, 'Gentle wind moving through tall jungle tree canopy, leaves rustling softly in slow waves, no birds, no insects, field recording'),
    'arroyo': (14, 'Clear shallow jungle creek flowing over stones, steady close water babble, field recording'),
    'cascada': (14, 'Large waterfall roar heard from thirty meters, steady full white water, field recording'),
    # voces del día
    'piha': (4, 'Screaming piha bird call, loud three note whistle pi-pi-yo echoing in the Amazon forest' + CAMPO),
    'tucan': (5, 'White-throated toucan yelping croaking call, several repeated notes in the Amazon canopy' + CAMPO),
    'guacamayos': (5, 'A pair of macaws flying overhead squawking raucously, passing by' + CAMPO),
    'oropendola': (4, 'Oropendola bird song, liquid gurgling bubbling descending call' + CAMPO),
    'tinamu': (5, 'Great tinamou, slow pure tremulous flute-like whistles in deep forest' + CAMPO),
    'hormiguerito': (4, 'Antbird accelerating trill of short whistled notes in rainforest undergrowth' + CAMPO),
    'loros': (5, 'Small flock of parakeets chattering in a tree top' + CAMPO),
    'carpintero': (4, 'Large woodpecker double knock drumming on a hollow trunk, echoing in rainforest' + CAMPO),
    'musico': (7, 'Musician wren song, delicate melodic pure whistled notes with pauses, Amazon forest' + CAMPO),
    'aulladores': (11, 'Troop of howler monkeys roaring far away across the rainforest canopy, deep long guttural howl rising and fading' + CAMPO),
    'monitos': (4, 'Squirrel monkeys chirping and twittering excitedly in branches' + CAMPO),
    'chicharra': (9, 'A single loud cicada buzz that swells up slowly and then dies away, tropical forest' + CAMPO),
    # voces de la noche
    'urutau': (6, 'Common potoo at night, haunting melancholic series of descending human-like whistles' + CAMPO),
    'buho': (4, 'Spectacled owl low pulsing hoots in the rainforest at night' + CAMPO),
    'ranas': (7, 'Tree frogs calling to each other at night beside a pond, clear plonk notes' + CAMPO),
    'sapo': (4, 'A single large cane toad low trill at night, close' + CAMPO),
    'rana_vidrio': (3, 'Single tiny tree frog, high short metallic peep repeated three times at night' + CAMPO),
    'jaguar_lejos': (6, 'Jaguar calling far away at night, repeated deep raspy sawing grunts' + CAMPO),
    # cualquier hora
    'rama': (3, 'A dry branch cracks and falls through leaves in the distance, forest' + CAMPO),
    'matorral': (3, 'A small animal scurrying through dry leaves and undergrowth, short burst' + CAMPO),
    'aleteo': (2, 'A large bird takes off flapping its wings heavily through leaves, close' + CAMPO),
    'mosquito': (4, 'A single mosquito buzzing close past the ear, coming and going, dry recording'),
    'zambullida': (2, 'Something heavy slides into a river, a single soft splash' + CAMPO),
    # animales cerca
    'jaguar': (3, 'Jaguar aggressive roar and snarl attacking, very close, terrifying' + CAMPO),
    'caiman': (3, 'Large caiman deep hissing growl then a hard jaw snap, very close' + CAMPO),
    'vibora': (2, 'Pit viper hiss and fast strike in dry leaves, close' + CAMPO),
    'pecari': (3, 'Angry peccary grunting and clacking its teeth, close' + CAMPO),
    'chillido': (2, 'Short squeal of a frightened small mammal running away' + CAMPO),
    'resoplido': (2, 'Tapir snort and short high whistle, close' + CAMPO),
    'gruñido': (2, 'Capybara sharp warning bark, close' + CAMPO),
    # el jugador
    'paso1': (.6, 'One single footstep of a boot on damp leaf litter in a forest, dry close recording'),
    'paso2': (.6, 'One single boot step on wet soil and small twigs, dry close recording'),
    'paso3': (.6, 'One single soft boot step on grass and leaves, dry close recording'),
    'paso_madera': (.6, 'One single boot footstep on an old wooden plank floor, dry close recording'),
    'paso_agua': (.9, 'One single leg step wading in shallow water, close recording'),
    'brazada': (1.6, 'One single swimming breaststroke arm movement in calm water, close recording'),
    'chapuzon': (2, 'A man jumps into deep water, big splash with bubbles'),
    'golpe_caida': (1.2, 'A heavy body falls hard on the ground, dull thud with a bone crack and leaves, close'),
    'hachazo1': (.9, 'One single axe chop biting into a green tree trunk, close dry recording'),
    'hachazo2': (.9, 'One single heavy axe hit on hard wood, chips flying, close dry recording'),
    'carne': (.9, 'One single axe blade hit into raw meat and bone, wet, close'),
    'cuerear': (3.5, 'Skinning an animal with a blade, tearing hide away from flesh, wet close foley'),
    'juntar': (.7, 'Hand quickly grabbing an object from leaves and putting it into a canvas backpack, short foley'),
    'mochila': (1.2, 'Opening a canvas backpack, buckle and fabric, short close foley'),
    'comer': (2, 'A man biting and chewing food, short close foley'),
    'beber': (1.6, 'A man drinking water from his hands, two gulps, close foley'),
    'pastilla': (1.6, 'Pill blister pack popped and a small bandage unwrapped, short close foley'),
    'quejido1': (1, 'Adult man short grunt of pain, hit in the stomach, close dry recording, no words'),
    'quejido2': (1.1, 'Adult man gasps in sharp pain through his teeth, close dry recording, no words'),
    'grito': (2, 'Adult man painful scream after being bitten, close, no words'),
    'jadeo': (3, 'Exhausted man breathing heavily, close dry recording, no words'),
    # el avión
    'cabina': (16, 'Interior of an airliner in cruise flight, steady low engine hum and air conditioning, faint seat rattle, no voices, no announcements'),
    'alarma': (5, 'Aircraft cockpit master warning, loud urgent repeating electronic alarm tone, heard in the cabin'),
    'sacudida': (7, 'Airplane cabin in violent turbulence, rattling panels, luggage bins opening and falling, metal stress groaning'),
    'gritos': (6, 'Airplane passengers panicking and screaming in fear during a sudden dive, inside cabin'),
    'picada': (7, 'Airplane engines whining in a steep dive, wind roar rising in pitch, inside the cabin'),
    'choque': (6, 'Massive airplane crash into jungle, metal tearing apart, trees snapping, huge impact, then sudden stop'),
    'zumbido': (8, 'High pitched ear ringing after an explosion, muffled, slowly fading out'),
    'chispas': (2, 'Short electrical sparks crackling from broken cables, close'),
    'metal': (5, 'Wrecked aircraft fuselage metal slowly creaking and ticking as it cools down, quiet jungle around'),
    'nene': (2.5, 'A happy four year old boy giggling softly, close, no words'),
    'despertar': (4, 'Adult man regains consciousness, coughs and groans weakly, close, no words'),
    # talar, construir, fuego y armas
    'cruje': (3.5, 'A big tree trunk cracking and splitting slowly as it starts to fall, deep wooden creaks and snaps, close, forest'),
    'arbol_cae': (4, 'A huge jungle tree crashes to the ground, branches snapping, heavy thud and leaves settling, close'),
    'maleza': (.9, 'One single fast machete slash through dense leafy undergrowth, close dry foley'),
    'construir': (.8, 'One single wooden log dropped and knocked into place against another log, close dry foley'),
    'fuego': (12, 'Small campfire burning, steady soft crackling and gentle flame, close, no other sounds, field recording'),
    'encender': (1.8, 'A lighter flicks and dry leaves catch fire with a small whoosh, close foley'),
    'asar': (4, 'Raw meat sizzling over a campfire, close'),
    'moto_arranca': (2.6, 'Chainsaw pull cord starting, engine catches and revs once, close'),
    'motosierra': (8, 'Chainsaw engine running at steady medium high throttle, constant, close, no wood cutting'),
    'arco_tensa': (1, 'Wooden bow being drawn, string tension creak, very close foley'),
    'arco_tira': (.8, 'Bow string released, sharp twang and arrow whoosh, very close foley'),
    'flechazo': (.7, 'One arrow thuds into a tree trunk and vibrates, close'),
    'tiro': (.7, 'Fast whoosh of a thrown spear passing through the air, close'),
    'vidrio': (2, 'Glass bottle shatters and gasoline ignites with a big fire whoosh, close'),
    'valija': (1.3, 'A plastic suitcase smashed open with one hard axe hit, latch breaking and clothes spilling, close'),
    'pagina': (.8, 'One thick old paper book page being turned, close foley'),
    'remo': (1.6, 'One single wooden paddle stroke in calm river water, close'),
    'huesos': (1, 'Dry bones rattling together briefly, close foley'),
    # la tribu: idioma inventado
    'tribu1': (2.5, 'Adult man says a short phrase in an invented unknown language, calm low babbling syllables, outdoors, close'),
    'tribu2': (2.5, 'Adult man asks something in an invented unknown language, curious rising intonation, fast soft syllables, outdoors'),
    'tribu3': (2.5, 'Adult woman says a short phrase in an invented unknown language, quick babbling syllables, outdoors'),
    'tribu4': (3, 'Two adults murmur to each other in an invented unknown language, clicks and soft syllables, outdoors'),
    'tribu5': (2.5, 'Adult woman calls out in an invented unknown language, surprised, two short syllables and a babble, outdoors'),
    'tribu_llama1': (2.5, 'Man far away hoots and yells a long ululating call through the jungle, no words, echo'),
    'tribu_llama2': (3, 'Group of adults whooping and ululating in the distance in the forest, no words, no music'),
    'tribu_grito1': (1.8, 'Adult man fierce war cry, sharp yell, running, no words, close'),
    'tribu_grito2': (1.8, 'Adult woman fierce high war cry, short ululating yell, no words, close'),
    'tribu_grito3': (2, 'Adult man shouts angry orders in an invented unknown language, aggressive, close'),
    'tribu_dolor1': (1, 'Adult man short yell of pain, no words, close dry recording'),
    'tribu_dolor2': (1, 'Adult woman short yell of pain, no words, close dry recording'),
    'gigante': (5, 'Huge deep inhuman breathing and slow heavy footsteps on metal floor walking away, ominous, a small child whimpers softly'),
}


def uno(n):
    seg, txt = S[n]; f = DEST / (n.replace('ñ', 'n') + '.mp3')
    req = urllib.request.Request(URL, json.dumps({'text': txt, 'model_id': 'eleven_text_to_sound_v3', 'duration_seconds': max(.5, seg), 'prompt_influence': .55}).encode(),
                                 {'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', ''), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=180) as r: mp3 = r.read()
    except Exception as e: return f'{n}: {e} {getattr(e, "read", bytes)()[:200]}'
    # mono, sin graves inútiles para un parlante chico y con el volumen parejo entre archivos
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'pipe:0', '-ac', '1', '-af', 'highpass=f=45,loudnorm=I=-20:TP=-2:LRA=16,aresample=32000', '-b:a', '56k', str(f)], input=mp3, capture_output=True)
    return f'{n}: {f.stat().st_size // 1024} KB' if not p.returncode else f'{n}: {p.stderr[-300:]}'


if __name__ == '__main__':
    DEST.mkdir(exist_ok=True); L = sys.argv[1:] or [n for n in S if not (DEST / (n.replace('ñ', 'n') + '.mp3')).exists()]
    print(f'{len(L)} sonidos, {sum(max(.5, S[n][0]) for n in L):.0f} s')
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(uno, L): print(r, flush=True)
