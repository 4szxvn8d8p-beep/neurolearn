import io, json, re, sys, wave
from pathlib import Path

import lameenc
from piper import PiperVoice, SynthesisConfig

WEB = Path(__file__).resolve().parent.parent
OUT = WEB / "public/audio/test"
VOICES = {"en": "en_US-ljspeech-high", "de": "de_DE-thorsten-high", "fr": "fr_FR-siwis-medium"}
SLOWER = {"en": 1.12, "de": 1.35, "fr": 1.25}
PAUSE = 0.35

WORDS = {
    "de": {"m1": "Tor See Brücke Turm See Hof", "m2": "Lager Sortierzentrum Hafen Haustür Sortierzentrum Paketbox", "m3": "Auge Funke Welle Arm Funke Speicher", "m4": "Startplatz Mond Raumstation Roten Mond Kometen", "m5": "Strand Höhle Palmenhain Vulkan Höhle Schiffswrack"},
    "en": {"m1": "gate lake bridge tower lake farm", "m2": "warehouse sorting harbor front sorting package~locker", "m3": "eye Spark Wave arm Spark memory", "m4": "launchpad moon space red moon comet", "m5": "beach cave palm volcano cave shipwreck"},
    "fr": {"m1": "portail lac pont tour lac ferme", "m2": "entrepôt tri port porte tri casier", "m3": "œil Étincelle Onde bras Étincelle mémoire", "m4": "rampe base station planète base comète", "m5": "plage grotte palmeraie volcan grotte épave"},
}


def texts(lang):
    src = (WEB / f"src/i18n/{lang}.ts").read_text()
    block = re.search(r"\n  network: \{\n(.*?)\n  \},", src, re.S)[1]
    return dict(re.findall(r'(m\d): "([^"]*)"', block))


def main(folder):
    OUT.mkdir(parents=True, exist_ok=True)
    cues = {}
    for lang, name in VOICES.items():
        voice = PiperVoice.load(Path(folder) / f"{name}.onnx")
        rate = voice.config.sample_rate
        for world, text in sorted(texts(lang).items()):
            sentences = re.findall(r"[^.]+\.", text)
            words = [w.replace("~", " ") for w in WORDS[lang][world].split()]
            pcm, times, w = b"", [], 0
            for k, sentence in enumerate(sentences):
                part = b"".join(c.audio_int16_bytes for c in voice.synthesize(sentence.strip(), SynthesisConfig(length_scale=SLOWER[lang])))
                start, length, pos = len(pcm) / 2 / rate, len(part) / 2 / rate, 0
                for _ in range(4 if k == 0 else 2):
                    pos = sentence.index(words[w], pos)
                    times.append(round(start + length * pos / len(sentence), 2))
                    pos += len(words[w])
                    w += 1
                pcm += part + b"\0\0" * int(rate * PAUSE)
            enc = lameenc.Encoder()
            enc.set_bit_rate(56), enc.set_in_sample_rate(rate), enc.set_channels(1), enc.set_quality(2)
            enc.silence()
            (OUT / f"{world}-{lang}.mp3").write_bytes(bytes(enc.encode(pcm) + enc.flush()))
            cues.setdefault(world, {})[lang] = times
            print(world, lang, f"{len(pcm) / 2 / rate:.1f} s", times)
    lines = "\n".join(f"  {w}: {{ " + ", ".join(f"{l}: {json.dumps(c[l])}" for l in ("de", "en", "fr")) + " }," for w, c in sorted(cues.items()))
    (WEB / "src/domain/learning/audio-cues.ts").write_text(
        'import type { NetworkId } from "./networks";\n\n'
        'export const AUDIO_CUES: Record<NetworkId, Record<"de" | "en" | "fr", readonly number[]>> = {\n' + lines + "\n};\n"
    )


main(sys.argv[1])
