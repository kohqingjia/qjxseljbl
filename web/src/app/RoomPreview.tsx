import React from 'react';

export type SpriteMood = 'idle' | 'listening' | 'talking' | 'celebrating';

// Temporary, original vector pixel-art concept. Edsel's final world module
// can replace this component without changing the QJ app shell.
function Pip({ mood, audioLevel }: { mood: SpriteMood; audioLevel: number }) {
  return <g className={'mochi-sprite mood-' + mood} shapeRendering="crispEdges">
    <ellipse cx="48" cy="104" rx="40" ry="8" fill="#544d38" opacity=".22"/>
    <g className="mochi-body">
      <path d="M73 63H88V54H98V62H104V81H96V92H77Z" fill="#57422f"/>
      <path d="M77 68H89V59H95V68H99V80H92V87H77Z" fill="#cf8251"/>
      <path d="M93 59H96V68H99V76H92V70H88V65H93Z" fill="#f9dfae"/>
      <path d="M26 53H69V62H77V88H71V100H58V92H39V100H25V91H19V65H26Z" fill="#57422f"/>
      <path d="M29 57H66V66H72V86H67V94H58V87H39V94H29V85H24V68H29Z" fill="#da9360"/>
      <path d="M37 66H59V89H37Z" fill="#fbe7b8"/>
      <path d="M20 58H75V65H67V72H56V66H20Z" fill="#405d45"/>
      <path d="M25 58H70V63H55V67H25Z" fill="#8db280"/>
      <path d="M52 67H64V80H58V76H52Z" fill="#638a61"/>
      <path d="M9 10H22V16H31V22H65V15H73V9H86V37H91V51H84V62H71V66H24V61H11V52H5V35H9Z" fill="#57422f"/>
      <path d="M14 16H21V22H29V28H67V22H75V15H81V39H86V50H80V57H68V61H27V56H16V49H10V37H14Z" fill="#e5a16b"/>
      <path d="M16 20H21V27H26V34H16Z M77 20H82V34H71V27H77Z" fill="#f3c8a2"/>
      <path d="M14 44H27V49H36V54H59V49H70V44H82V53H76V59H64V62H30V59H20V53H14Z" fill="#fff0cb"/>
      <path d="M28 36H36V44H28Z M60 36H68V44H60Z" fill="#483b2d"/>
      <path d="M30 36H33V39H30Z M62 36H65V39H62Z" fill="#fff5dc"/>
      <path d="M44 47H52V52H44Z" fill="#483b2d"/>
      {mood === 'talking' ? <rect className="mouth-talk" x="44" y="55" width="8" height={Math.max(2, Math.min(8, 2 + audioLevel * 20))} fill="#784a37"/> : <path d="M45 55H51V58H45Z" fill="#784a37"/>}
      <path d="M19 49H26V52H19Z M71 49H78V52H71Z" fill="#e99d91"/>
    </g>
    {mood === 'celebrating' && <g className="sprite-sparkles" fill="#f7cc67"><path d="M-8 22H-3V17H2V22H7V27H2V32H-3V27H-8Z"/><path d="M91 9H96V4H101V9H106V14H101V19H96V14H91Z"/><rect x="106" y="39" width="6" height="6"/></g>}
    {mood === 'listening' && <g fill="#f9f3d7"><rect x="101" y="20" width="5" height="5"/><rect x="110" y="14" width="5" height="5"/><rect x="110" y="30" width="5" height="5"/></g>}
  </g>;
}

export default function RoomPreview({ mood, memoryCount, spot = 'room', audioLevel = 0, souvenirImage, level = 1 }: { mood: SpriteMood; memoryCount: number; spot?: string; audioLevel?: number; souvenirImage?: string; level?: number }) {
  const position = spot === 'desk' ? [448, 235] : spot === 'bed' ? [180, 232] : spot === 'shelf' ? [408, 214] : [305, 246];
  return <svg className="room-art" viewBox="0 0 720 440" role="img" aria-label="Pip the fox in a cosy pixel-art room with a sunny window, desk, books, plants and a memory shelf">
    <defs>
      <pattern id="wall" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#cad7ba"/><path d="M0 0H40M0 0V40" stroke="#b4c3a4" strokeWidth="1" opacity=".42"/><rect x="20" y="19" width="2" height="2" fill="#abbf9a" opacity=".5"/></pattern>
      <pattern id="floor" width="84" height="30" patternUnits="userSpaceOnUse"><rect width="84" height="30" fill="#dfbd91"/><path d="M0 29H84M42 0V29" stroke="#c49c71" strokeWidth="2" opacity=".65"/><path d="M7 9H28M54 19H75" stroke="#eed2ac" strokeWidth="3" opacity=".7"/></pattern>
      <clipPath id="window-clip"><rect x="70" y="62" width="174" height="119"/></clipPath>
    </defs>
    <rect width="720" height="440" fill="#f0e6cc"/>
    <rect x="21" y="22" width="678" height="258" rx="4" fill="url(#wall)"/>
    <path d="M21 264H699V280H21Z" fill="#a3b48f"/>
    <path d="M21 278H699L720 440H0Z" fill="url(#floor)"/>
    <path d="M21 22H699V34H21Z" fill="#e3ead6"/>
    <path d="M21 34H30V264H21ZM690 34H699V264H690Z" fill="#b1c09f"/>
    {/* Sunny window */}
    <g shapeRendering="crispEdges">
      <rect x="54" y="48" width="205" height="150" fill="#667e60" opacity=".22"/>
      <rect x="59" y="44" width="196" height="148" fill="#745b42"/>
      <rect x="64" y="49" width="186" height="137" fill="#f4ddb0"/>
      <g clipPath="url(#window-clip)">
        <rect x="70" y="62" width="174" height="119" fill="#b9d9e4"/>
        <rect x="194" y="70" width="27" height="27" fill="#fae2a0"/>
        <path d="M74 87H93V82H114V87H127V96H74Z M151 105H166V99H190V105H201V114H151Z" fill="#f3f6e7"/>
        <path d="M70 150H91V137H115V128H139V144H168V133H194V146H220V135H244V181H70Z" fill="#97b68a"/>
        <path d="M70 164H103V152H128V159H153V146H180V160H210V151H244V181H70Z" fill="#6f9b74"/>
      </g>
      <rect x="151" y="56" width="8" height="128" fill="#f7e5c0"/>
      <rect x="70" y="116" width="174" height="8" fill="#f7e5c0"/>
      <rect x="49" y="187" width="215" height="10" fill="#8e6c4c"/><rect x="49" y="187" width="215" height="4" fill="#d4aa76"/>
      <path d="M49 49H78V89H70V150H57V108H49Z M237 49H266V108H258V150H245V89H237Z" fill="#f5e7c6"/>
      <path d="M58 52H65V132H58ZM249 52H256V132H249Z" fill="#e5cc9d"/>
      <rect x="47" y="40" width="219" height="5" fill="#806548"/>
    </g>
    {/* Framed botanical */}
    <g shapeRendering="crispEdges">
      <rect x="312" y="63" width="62" height="78" fill="#879d7c" opacity=".3"/>
      <rect x="306" y="57" width="62" height="78" fill="#8d6b4b"/><rect x="311" y="62" width="52" height="68" fill="#fbefcf"/>
      <path d="M335 118V81H340V118ZM335 96H326V88H335ZM340 103H351V95H340ZM335 112H324V103H335Z" fill="#7f9d6c"/>
      <rect x="322" y="118" width="29" height="4" fill="#d0b184"/>
    </g>
    {/* Memory shelf */}
    <g shapeRendering="crispEdges">
      <rect x="432" y="112" width="222" height="9" fill="#76563e" opacity=".2"/>
      <rect x="425" y="105" width="230" height="10" fill="#936b4b"/><rect x="425" y="103" width="230" height="5" fill="#c99966"/>
      <path d="M440 113V127H448V113ZM633 113V127H641V113Z" fill="#8c694a"/>
      <rect x="441" y="76" width="15" height="27" fill="#8c9e72"/><rect x="457" y="69" width="15" height="34" fill="#ca966c"/><rect x="474" y="80" width="12" height="23" fill="#f1d08c"/>
      <rect x="442" y="81" width="13" height="3" fill="#e2e5b5"/><rect x="458" y="74" width="13" height="3" fill="#e6bd8f"/>
      <path d="M508 84H534V103H508Z" fill="#a96f4b"/><path d="M510 88H532V103H510Z" fill="#e5b98c"/>
      <path d="M518 84V67H522V84ZM518 76H509V70H518ZM522 72H531V66H522Z" fill="#588562"/>
      {souvenirImage ? <g className="memory-souvenir"><rect x="550" y="50" width="54" height="53" rx="2" fill="#f9eed5" stroke="#936b4b" strokeWidth="2"/><image href={souvenirImage} x="553" y="53" width="48" height="47" preserveAspectRatio="xMidYMid meet"/></g> : memoryCount > 0 ? <g className="memory-souvenir"><path d="M560 85H594V91H590V99H564V91H560Z" fill="#865f42"/><path d="M564 85H590V91H586V96H568V91H564Z" fill="#e9bc73"/><rect x="566" y="80" width="20" height="5" fill="#f5d99c"/><path d="M579 81L594 67L598 70L585 84Z" fill="#78563e"/><rect x="558" y="102" width="39" height="2" fill="#efc47b"/></g> : <g><rect x="562" y="78" width="28" height="24" fill="#d8c6a0"/><rect x="566" y="82" width="20" height="16" fill="#f5e7c5"/><path d="M571 94L576 87L581 94Z" fill="#bacba5"/></g>}
      <path d="M620 76H633V83H638V103H615V83H620Z" fill="#b8a5ba"/><rect x="619" y="88" width="15" height="11" fill="#d3c3d7"/><rect x="623" y="70" width="8" height="6" fill="#846a87"/>
    </g>
    {/* Bed */}
    <g shapeRendering="crispEdges">
      <path d="M41 242H216V328H41Z" fill="#a7805c" opacity=".23"/>
      <rect x="44" y="216" width="24" height="111" fill="#916c4a"/><rect x="48" y="211" width="16" height="9" fill="#ce9d6b"/>
      <rect x="59" y="230" width="157" height="75" fill="#805c42"/><rect x="65" y="236" width="146" height="58" fill="#fff0d2"/>
      <rect x="71" y="243" width="44" height="38" fill="#e2d6bb"/><rect x="74" y="241" width="41" height="34" fill="#faf1dd"/>
      <rect x="116" y="236" width="95" height="62" fill="#91ad88"/><path d="M116 244H211V250H116ZM116 270H211V276H116Z" fill="#b9cba7"/>
      <path d="M140 236H145V298H140ZM183 236H188V298H183Z" fill="#779971" opacity=".7"/>
      <rect x="59" y="299" width="157" height="11" fill="#b68a60"/><rect x="67" y="310" width="9" height="17" fill="#805c42"/><rect x="199" y="310" width="9" height="17" fill="#805c42"/>
    </g>
    {/* Desk, laptop and stool */}
    <g shapeRendering="crispEdges">
      <rect x="487" y="247" width="184" height="11" fill="#7d5a41" opacity=".25"/>
      <rect x="491" y="212" width="167" height="13" fill="#986c48"/><rect x="487" y="207" width="175" height="10" fill="#d2a372"/>
      <rect x="495" y="225" width="11" height="80" fill="#916b4d"/><rect x="641" y="225" width="11" height="80" fill="#916b4d"/>
      <rect x="506" y="227" width="135" height="8" fill="#b98a62"/>
      <rect x="533" y="157" width="73" height="45" fill="#546b59"/><rect x="538" y="162" width="63" height="35" fill="#b8d5cc"/>
      <rect x="543" y="167" width="21" height="4" fill="#f1ecd2"/><path d="M543 176H590V180H543ZM543 186H578V190H543Z" fill="#779f96"/>
      <path d="M530 201H609V207H530Z" fill="#7b9181"/>
      <rect x="616" y="189" width="18" height="18" fill="#edcf91"/><rect x="634" y="193" width="6" height="9" fill="#d5a665"/><rect x="619" y="192" width="12" height="3" fill="#9a724a"/>
      <path d="M506 181H522V186H506ZM511 186H517V207H511Z" fill="#efc56f"/><rect x="503" y="174" width="23" height="7" fill="#e3ad50"/>
      <rect x="552" y="272" width="52" height="13" fill="#9c7755"/><rect x="548" y="268" width="60" height="10" fill="#d5ab7f"/>
      <rect x="555" y="285" width="8" height="34" fill="#8d694d"/><rect x="592" y="285" width="8" height="34" fill="#8d694d"/>
    </g>
    {level >= 2 && <g shapeRendering="crispEdges"><rect x="288" y="156" width="75" height="48" fill="#987c56"/><rect x="293" y="161" width="65" height="38" fill="#f6e8c3"/><path d="M325 167H331V175H339V181H331V189H325V181H317V175H325Z" fill="#c59c46"/><rect x="308" y="194" width="34" height="2" fill="#a8ba8d"/></g>}
    {level >= 3 && <g shapeRendering="crispEdges"><rect x="232" y="235" width="42" height="52" fill="#917151"/><rect x="237" y="240" width="32" height="42" fill="#ecd2a5"/><path d="M248 255H260V272H248Z" fill="#bf975e"/><path d="M254 255V243H257V255ZM254 249H246V244H254Z" fill="#648962"/></g>}
    {/* Rug and plant */}
    <g shapeRendering="crispEdges">
      <path d="M255 326H466L486 341V402H232V341Z" fill="#a8735e" opacity=".16"/>
      <path d="M262 317H454L476 337V391H240V337Z" fill="#bd866f"/>
      <path d="M268 324H448L468 342V383H248V342Z" fill="#e2b69b"/>
      <path d="M277 331H439L460 348V376H256V348Z" fill="#f0cfb3"/>
      <path d="M280 353H436V358H280ZM307 366H409V371H307Z" fill="#d7a38b"/>
      <path d="M242 390V400H248V390ZM260 390V400H266V390ZM450 390V400H456V390ZM468 390V400H474V390Z" fill="#d6a48b"/>
      <rect x="666" y="302" width="25" height="8" fill="#9d7759"/><path d="M662 278H695V304H688V314H669V304H662Z" fill="#bb8060"/>
      <rect x="668" y="283" width="21" height="23" fill="#d9986f"/>
      <path d="M677 280V238H682V280ZM677 263H662V251H653V239H670V250H677ZM682 257H695V247H704V233H690V246H682ZM677 243H670V226H679V215H688V233H682V243Z" fill="#628f63"/>
      <path d="M661 240H667V249H661ZM690 236H696V245H690Z" fill="#91b77e"/>
    </g>
    <g className="sprite-position" style={{transform: `translate(${position[0]}px, ${position[1]}px)`}}><Pip mood={mood} audioLevel={audioLevel}/></g>
    <g opacity=".9" fill="#f8e6b2"><rect x="270" y="219" width="4" height="4"/><rect x="283" y="231" width="3" height="3"/><rect x="414" y="195" width="4" height="4"/></g>
  </svg>;
}
