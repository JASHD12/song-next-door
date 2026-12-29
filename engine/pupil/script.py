"""Titles in Hindi letters, word by word. Only titles whose every word stands here are written in Hindi: nothing is spelled by guess."""

from __future__ import annotations

_WORDS = """
tum तुम|hi ही|ho हो|dil दिल|hai है|mein में|main मैं|ke के|ka का|ki की|ko को|se से|tera तेरा|teri तेरी|tere तेरे|mera मेरा|meri मेरी|mere मेरे|tu तू|aur और|na ना|ye ये|yeh ये|wo वो|woh वो
pyar प्यार|pyaar प्यार|ishq इश्क़|mohabbat मोहब्बत|sanam सनम|jaan जान|jaana जाना|jaane जाने|zindagi ज़िंदगी|raat रात|raatein रातें|din दिन|chand चाँद|chaand चाँद|sitara सितारा|sitare सितारे|aankhen आँखें|nain नैन|naina नैना
aaj आज|kal कल|kabhi कभी|kuch कुछ|kya क्या|kyun क्यूँ|kyon क्यों|kaise कैसे|kaun कौन|koi कोई|hum हम|humko हमको|hume हमें|mujhe मुझे|tujhe तुझे|tumhe तुम्हें|tujhse तुझसे|tumse तुमसे|mujhse मुझसे|sab सब
baarish बारिश|barish बारिश|barsaat बरसात|sawan सावन|badal बादल|pani पानी|paani पानी|hawa हवा|dhoop धूप|suraj सूरज|subah सुबह|shaam शाम|mausam मौसम|dariya दरिया|samandar समंदर|aasman आसमान|zameen ज़मीन|duniya दुनिया
sapna सपना|sapne सपने|khwab ख़्वाब|khwaab ख़्वाब|yaad याद|yaadein यादें|yaar यार|yaara यारा|dost दोस्त|dosti दोस्ती|saath साथ|saathiya साथिया|bina बिना|sang संग|piya पिया|sajna सजना|saiyaan सैयाँ|balam बलम|sona सोना
gori गोरी|chura चुरा|liya लिया|diya दिया|gaya गया|gayi गई|aaya आया|aayi आई|aa आ|ja जा|jao जाओ|aao आओ|raha रहा|rahe रहे|rahi रही|tha था|thi थी|hua हुआ|hoon हूँ|hun हूँ|hain हैं|nahi नहीं|nahin नहीं|bhi भी|toh तो|to तो
phir फिर|jab जब|tab तब|ab अब|jo जो|agar अगर|har हर|ek एक|do दो|pal पल|lamha लम्हा|safar सफ़र|manzil मंज़िल|raasta रास्ता|raah राह|ghar घर|gaon गाँव|desh देश|rang रंग|holi होली|mehndi मेहंदी|dulhan दुल्हन|chudi चूड़ी|kangan कंगना
maa माँ|papa पापा|bhai भाई|behna बहना|beta बेटा|khuda ख़ुदा|rab रब|maula मौला|allah अल्लाह|ram राम|krishna कृष्ण|shiv शिव|om ॐ|jai जय|dua दुआ|khushi ख़ुशी|gham ग़म|dard दर्द|judai जुदाई|bewafa बेवफ़ा|deewana दीवाना|deewani दीवानी
pagal पागल|mast मस्त|masti मस्ती|nasha नशा|sharab शराब|jadoo जादू|kesariya केसरिया|laal लाल|neela नीला|kala काला|kali काली|gulabi गुलाबी|phool फूल|gulab गुलाब|baagh बाग़|panchhi पंछी|koyal कोयल|mor मोर|titli तितली
channa चन्ना|mereya मेरेया|ve वे|tenu तेनू|nu नू|kitna कितना|kitni कितनी|itna इतना|itni इतनी|bahut बहुत|thoda थोड़ा|zara ज़रा|sun सुन|suno सुनो|bol बोल|bolo बोलो|keh कह|kehna कहना|dekha देखा|dekho देखो|dekhte देखते|dekhi देखी
aashiqui आशिक़ी|aashiq आशिक़|humsafar हमसफ़र|humdum हमदम|hamdard हमदर्द|rehna रहना|jeena जीना|marna मरना|marjaavaan मरजावाँ|chal चल|chalo चलो|chale चले|chaiyya छैयाँ|chhod छोड़|milan मिलन|mil मिल|mile मिले|milna मिलना|chahe चाहे
lag लग|gale गले|baby बेबी|naam नाम|baat बात|baatein बातें|baaten बातें|awaaz आवाज़|geet गीत|gaana गाना|sur सुर|taal ताल|bulleya बुल्लेया|jogi जोगी|heer हीर|ranjha राँझा|patola पटोला|jhumka झुमका|nazar नज़र|chehra चेहरा|husn हुस्न
adhoora अधूरा|adhura अधूरा|pehla पहला|pehli पहली|pehle पहले|aakhri आख़िरी|naya नया|nayi नई|purani पुरानी|purana पुराना|sach सच|jhooth झूठ|wada वादा|vaada वादा|kasam क़सम|intezaar इंतज़ार|intezar इंतज़ार|tanha तन्हा|tanhai तन्हाई|akela अकेला
"""  # fmt: skip
WORDS = dict(pair.split(" ", 1) for line in _WORDS.strip().splitlines() for pair in line.split("|"))


def in_hindi(title: str) -> str:
    """The title in Hindi letters, or "" if a word of it is not known."""
    words = [WORDS.get(w.lower().strip(",.!?'")) for w in title.split()]
    return " ".join(w for w in words if w) if words and all(words) else ""
