// Written by tools/licences.mjs. Do not change it by hand.

export interface Licence {
  name: string;
  /** "" for what has none, such as the typeface */
  version: string;
  /** Its short name, such as MIT */
  licence: string;
  /** All of its words, with the names of the authors. The same text for many packages */
  text: string;
}

const MIT = "Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.";
const t1 = "MIT License\n\nCopyright (c) 2026 the owner of Song Next Door\n\n" + MIT;
const t2 = "Copyright 2021 The Anek Project Authors (https://github.com/EkType/Anek)\n\nThis Font Software is licensed under the SIL Open Font License, Version 1.1. This license is copied below, and is also available with a FAQ at: http://scripts.sil.org/OFL\n\n-----------------------------------------------------------\nSIL OPEN FONT LICENSE Version 1.1 - 26 February 2007\n-----------------------------------------------------------\n\nPREAMBLE\nThe goals of the Open Font License (OFL) are to stimulate worldwide development of collaborative font projects, to support the font creation efforts of academic and linguistic communities, and to provide a free and open framework in which fonts may be shared and improved in partnership with others.\n\nThe OFL allows the licensed fonts to be used, studied, modified and redistributed freely as long as they are not sold by themselves. The fonts, including any derivative works, can be bundled, embedded, redistributed and/or sold with any software provided that any reserved names are not used by derivative works. The fonts and derivatives, however, cannot be released under any other type of license. The requirement for fonts to remain under this license does not apply to any document created using the fonts or their derivatives.\n\nDEFINITIONS\n\"Font Software\" refers to the set of files released by the Copyright Holder(s) under this license and clearly marked as such. This may include source files, build scripts and documentation.\n\n\"Reserved Font Name\" refers to any names specified as such after the copyright statement(s).\n\n\"Original Version\" refers to the collection of Font Software components as distributed by the Copyright Holder(s).\n\n\"Modified Version\" refers to any derivative made by adding to, deleting, or substituting -- in part or in whole -- any of the components of the Original Version, by changing formats or by porting the Font Software to a new environment.\n\n\"Author\" refers to any designer, engineer, programmer, technical writer or other person who contributed to the Font Software.\n\nPERMISSION & CONDITIONS\nPermission is hereby granted, free of charge, to any person obtaining a copy of the Font Software, to use, study, copy, merge, embed, modify, redistribute, and sell modified and unmodified copies of the Font Software, subject to the following conditions:\n\n1) Neither the Font Software nor any of its individual components, in Original or Modified Versions, may be sold by itself.\n\n2) Original or Modified Versions of the Font Software may be bundled, redistributed and/or sold with any software, provided that each copy contains the above copyright notice and this license. These can be included either as stand-alone text files, human-readable headers or in the appropriate machine-readable metadata fields within text or binary files as long as those fields can be easily viewed by the user.\n\n3) No Modified Version of the Font Software may use the Reserved Font Name(s) unless explicit written permission is granted by the corresponding Copyright Holder. This restriction only applies to the primary font name as presented to the users.\n\n4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font Software shall not be used to promote, endorse or advertise any Modified Version, except to acknowledge the contribution(s) of the Copyright Holder(s) and the Author(s) or with their explicit written permission.\n\n5) The Font Software, modified or unmodified, in part or in whole, must be distributed entirely under this license, and must not be distributed under any other license. The requirement for fonts to remain under this license does not apply to any document created using the Font Software.\n\nTERMINATION\nThis license becomes null and void if any of the above conditions are not met.\n\nDISCLAIMER\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE FONT SOFTWARE.";
const t3 = "Thanks to ListenBrainz and MusicBrainz by the MetaBrainz Foundation, and to Wikidata, for open data. Everyone may use it, without conditions (CC0 1.0).\n\nhttps://listenbrainz.org\nhttps://musicbrainz.org\nhttps://www.wikidata.org\nhttps://creativecommons.org/publicdomain/zero/1.0/";
const t4 = "MIT License\n\nCopyright (c) 2014-present Sebastian McKenzie and other contributors\n\n" + MIT;
const t5 = "The MIT License (MIT)\n\nCopyright (c) 2015-present 650 Industries, Inc. (aka Expo)\n\n" + MIT;
const t6 = "MIT License\n\nCopyright (c) 2022 WorkOS\n\n" + MIT;
const t7 = "MIT License\n\nCopyright (c) Meta Platforms, Inc. and affiliates.\n\n" + MIT;
const t8 = "ISC License\n\nCopyright (c) 2021, Andrea Giammarchi, @WebReflection\n\nPermission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.";
const t9 = "The MIT License (MIT)\n\nCopyright (c) 2012-20 Ionică Bizău <bizauionica@gmail.com> (https://ionicabizau.net)\n\n" + MIT;
const t10 = "MIT License\n\nCopyright (c) Sindre Sorhus <sindresorhus@gmail.com> (sindresorhus.com)\n\n" + MIT;
const t11 = "Copyright 2009–2014 Contributors. All rights reserved.\n\n" + MIT;
const t12 = "The MIT License (MIT)\n\nCopyright (c) 2015-present James Ide\n\n" + MIT;
const t13 = "The MIT License (MIT)\n\nCopyright (c) 2014 Jameson Little\n\n" + MIT;
const t14 = "MIT License\n\nCopyright (c) Facebook, Inc. and its affiliates.\n\n" + MIT;
const t15 = "MIT License\n\nCopyright (c) 2013-present, Facebook, Inc.\n\n" + MIT;
const t16 = "MIT License\n\nCopyright (c) 2019 Alexander Reardon\n\n" + MIT;
const t17 = "The MIT License (MIT)\n\nCopyright 2017 Andrey Sitnik <andrey@sitnik.ru>\n\n" + MIT;
const t18 = "The MIT License (MIT)\nCopyright (c) 2016 Andres Suarez\n\n" + MIT;
const t19 = "Copyright (c) 2014 Forbes Lindesay\n\n" + MIT;
const t20 = "MIT License\n\nCopyright (c) 2018 Formidable Labs\nCopyright (c) 2017 Evgeny Poberezkin\n\n" + MIT;
const t21 = "The MIT License (MIT)\n\nCopyright (c) 2021 Software Mansion\n\n" + MIT;
const t22 = "MIT License\n\nCopyright (c) 2017 React Native Community\n\n" + MIT;
const t23 = "The MIT License (MIT)\n\nCopyright (c) 2016 Software Mansion <swmansion.com>\n\n" + MIT;
const t24 = "MIT License\n\nCopyright (c) 2024 Mathieu Acthernoene\n\n" + MIT;
const t25 = "MIT License\n\nCopyright (c) 2019 Th3rd Wave\n\n" + MIT;
const t26 = "The MIT License (MIT)\n\nCopyright (c) 2018 Software Mansion <swmansion.com>\n\n" + MIT;
const t27 = "MIT License\n\nCopyright (c) 2024 nobody\n" + MIT;
const t28 = "MIT License\n\nCopyright (c) 2014-present, Facebook, Inc.\n\n" + MIT;
const t29 = "MIT License\n\nCopyright (c) 2014-2019 Georg Tavonius\n\n" + MIT;
const t30 = "MIT License\n\nCopyright (c) 2026 React Navigation Contributors\n\n" + MIT;
const t31 = "MIT License\n\nCopyright (c) 2023 Satyajit Sahoo\n\n" + MIT;
const t32 = "MIT License\n\nCopyright (c) 2022 Satyajit Sahoo\n\n" + MIT;
const t33 = "Copyright (c) 2014-2023 GitHub, Inc.\n\n" + MIT;
const t34 = "MIT License\n\nCopyright (c) Phil Pluckthun,\nCopyright (c) 650 Industries, Inc. (aka Expo),\nCopyright (c) Sebastian Mayr\n\n" + MIT;

/** What the app is made of: first our own part, the typeface and the song data, then the packages from A to Z */
export const LICENCES: Licence[] = [
  { name: "Song Next Door", version: "", licence: "MIT", text: t1 },
  { name: "Anek Latin, the typeface of the titles", version: "", licence: "OFL-1.1", text: t2 },
  { name: "ListenBrainz, open data", version: "", licence: "CC0-1.0", text: t3 },
  { name: "MusicBrainz, open data", version: "", licence: "CC0-1.0", text: t3 },
  { name: "Wikidata, open data", version: "", licence: "CC0-1.0", text: t3 },
  { name: "@babel/runtime", version: "7.29.20", licence: "MIT", text: t4 },
  { name: "@expo/cli", version: "58.1.27", licence: "MIT", text: t5 },
  { name: "@expo/dom-webview", version: "58.0.2", licence: "MIT", text: t5 },
  { name: "@expo/log-box", version: "58.0.16", licence: "MIT", text: t5 },
  { name: "@expo/log-box-utils", version: "58.0.2", licence: "MIT", text: t5 },
  { name: "@expo/metro-runtime", version: "58.0.19", licence: "MIT", text: t5 },
  { name: "@radix-ui/react-collection", version: "1.2.4", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-compose-refs", version: "1.1.7", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-context", version: "1.3.2", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-direction", version: "1.2.2", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-id", version: "1.1.7", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-presence", version: "1.1.15", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-primitive", version: "2.2.4", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-roving-focus", version: "1.2.6", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-slot", version: "1.5.4", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-tabs", version: "1.2.6", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-use-callback-ref", version: "1.1.7", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-use-controllable-state", version: "1.3.4", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-use-effect-event", version: "0.0.7", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-use-is-hydrated", version: "0.1.5", licence: "MIT", text: t6 },
  { name: "@radix-ui/react-use-layout-effect", version: "1.1.6", licence: "MIT", text: t6 },
  { name: "@radix-ui/utils", version: "0.0.6", licence: "MIT", text: t6 },
  { name: "@react-native/asset-utils", version: "0.88.2", licence: "MIT", text: t7 },
  { name: "@react-native/js-polyfills", version: "0.88.2", licence: "MIT", text: t7 },
  { name: "@react-native/normalize-colors", version: "0.88.1", licence: "MIT", text: t7 },
  { name: "@react-native/normalize-colors", version: "0.88.2", licence: "MIT", text: t7 },
  { name: "@react-native/virtualized-lists", version: "0.88.2", licence: "MIT", text: t7 },
  { name: "@ungap/structured-clone", version: "1.4.1", licence: "ISC", text: t8 },
  { name: "anser", version: "1.4.10", licence: "MIT", text: t9 },
  { name: "ansi-regex", version: "5.0.1", licence: "MIT", text: t10 },
  { name: "asap", version: "2.0.6", licence: "MIT", text: t11 },
  { name: "await-lock", version: "2.2.2", licence: "MIT", text: t12 },
  { name: "base64-js", version: "1.5.1", licence: "MIT", text: t13 },
  { name: "expo", version: "58.1.5", licence: "MIT", text: t5 },
  { name: "expo-asset", version: "58.0.21", licence: "MIT", text: t5 },
  { name: "expo-audio", version: "58.0.12", licence: "MIT", text: t5 },
  { name: "expo-constants", version: "58.0.16", licence: "MIT", text: t5 },
  { name: "expo-crypto", version: "58.0.9", licence: "MIT", text: t5 },
  { name: "expo-file-system", version: "58.0.18", licence: "MIT", text: t5 },
  { name: "expo-font", version: "58.0.12", licence: "MIT", text: t5 },
  { name: "expo-glass-effect", version: "58.0.6", licence: "MIT", text: t5 },
  { name: "expo-image", version: "58.0.19", licence: "MIT", text: t5 },
  { name: "expo-keep-awake", version: "58.0.4", licence: "MIT", text: t5 },
  { name: "expo-linking", version: "58.0.18", licence: "MIT", text: t5 },
  { name: "expo-modules-core", version: "58.2.4", licence: "MIT", text: t5 },
  { name: "expo-modules-jsi", version: "58.0.24", licence: "MIT", text: t5 },
  { name: "expo-router", version: "58.1.2", licence: "MIT", text: t5 },
  { name: "expo-sharing", version: "58.0.25", licence: "MIT", text: t5 },
  { name: "expo-splash-screen", version: "58.0.16", licence: "MIT", text: t5 },
  { name: "expo-sqlite", version: "58.0.20", licence: "MIT", text: t5 },
  { name: "expo-status-bar", version: "58.0.6", licence: "MIT", text: t5 },
  { name: "expo-system-ui", version: "58.0.7", licence: "MIT", text: t5 },
  { name: "flow-enums-runtime", version: "0.0.6", licence: "MIT", text: t14 },
  { name: "invariant", version: "2.2.4", licence: "MIT", text: t15 },
  { name: "memoize-one", version: "5.2.1", licence: "MIT", text: t16 },
  { name: "nanoid", version: "3.3.20", licence: "MIT", text: t17 },
  { name: "nullthrows", version: "1.1.1", licence: "MIT", text: t18 },
  { name: "promise", version: "8.3.0", licence: "MIT", text: t19 },
  { name: "react", version: "19.3.0", licence: "MIT", text: t7 },
  { name: "react-fast-compare", version: "3.2.4", licence: "MIT", text: t20 },
  { name: "react-freeze", version: "1.0.4", licence: "MIT", text: t21 },
  { name: "react-is", version: "19.3.1", licence: "MIT", text: t7 },
  { name: "react-native", version: "0.88.2", licence: "MIT", text: t7 },
  { name: "react-native-drawer-layout", version: "4.2.14", licence: "MIT", text: t22 },
  { name: "react-native-gesture-handler", version: "3.5.2", licence: "MIT", text: t23 },
  { name: "react-native-is-edge-to-edge", version: "1.3.1", licence: "MIT", text: t24 },
  { name: "react-native-reanimated", version: "4.9.0", licence: "MIT", text: t23 },
  { name: "react-native-safe-area-context", version: "5.11.1", licence: "MIT", text: t25 },
  { name: "react-native-screens", version: "4.31.0", licence: "MIT", text: t26 },
  { name: "react-native-worklets", version: "0.15.0", licence: "MIT", text: t27 },
  { name: "regenerator-runtime", version: "0.13.11", licence: "MIT", text: t28 },
  { name: "scheduler", version: "0.28.0", licence: "MIT", text: t7 },
  { name: "stacktrace-parser", version: "0.1.11", licence: "MIT", text: t29 },
  { name: "standard-navigation", version: "0.0.5", licence: "MIT", text: t30 },
  { name: "use-latest-callback", version: "0.2.6", licence: "MIT", text: t31 },
  { name: "warn-once", version: "0.1.1", licence: "MIT", text: t32 },
  { name: "whatwg-fetch", version: "3.6.20", licence: "MIT", text: t33 },
  { name: "whatwg-url-minimum", version: "0.2.0", licence: "MIT", text: t34 },
];
