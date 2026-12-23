// Ícones pixel-art recortados das folhas enviadas pelo jogador
// (Full_Spritesheet / 64x64: itens, armas, armaduras e símbolos;
// Spritesheet_UI_Flat + Animated: check, seta, sliders, painéis e cantos).
// Fundo branco removido nos recortes; exibição com image-rendering: pixelated.
import armorBlue from "./assets/icons/armor-blue.png";
import armorOrange from "./assets/icons/armor-orange.png";
import armorSilver from "./assets/icons/armor-silver.png";
import axe from "./assets/icons/axe.png";
import bookGreen from "./assets/icons/book-green.png";
import bookPurple from "./assets/icons/book-purple.png";
import boots from "./assets/icons/boots.png";
import bow from "./assets/icons/bow.png";
import bread from "./assets/icons/bread.png";
import chest from "./assets/icons/chest.png";
import clover from "./assets/icons/clover.png";
import coins from "./assets/icons/coins.png";
import compassBlue from "./assets/icons/compass-blue.png";
import compassRose from "./assets/icons/compass-rose.png";
import cornerBl from "./assets/icons/corner-bl.png";
import cornerBr from "./assets/icons/corner-br.png";
import cornerTl from "./assets/icons/corner-tl.png";
import cornerTr from "./assets/icons/corner-tr.png";
import crossGold from "./assets/icons/cross-gold.png";
import crossGreen from "./assets/icons/cross-green.png";
import crossRed from "./assets/icons/cross-red.png";
import crown from "./assets/icons/crown.png";
import crystal from "./assets/icons/crystal.png";
import dagger from "./assets/icons/dagger.png";
import diamondBlue from "./assets/icons/diamond-blue.png";
import flower from "./assets/icons/flower.png";
import fork from "./assets/icons/fork.png";
import gemCyan from "./assets/icons/gem-cyan.png";
import gemOrange from "./assets/icons/gem-orange.png";
import gemRed from "./assets/icons/gem-red.png";
import gloves from "./assets/icons/gloves.png";
import goblet from "./assets/icons/goblet.png";
import hammer from "./assets/icons/hammer.png";
import heartGreen from "./assets/icons/heart-green.png";
import heartRed from "./assets/icons/heart-red.png";
import hearts from "./assets/icons/hearts.png";
import helmet from "./assets/icons/helmet.png";
import house from "./assets/icons/house.png";
import key from "./assets/icons/key.png";
import mace from "./assets/icons/mace.png";
import magnifier from "./assets/icons/magnifier.png";
import mushroom from "./assets/icons/mushroom.png";
import necklace from "./assets/icons/necklace.png";
import orbBlue from "./assets/icons/orb-blue.png";
import pickaxe from "./assets/icons/pickaxe.png";
import potion from "./assets/icons/potion.png";
import pouch from "./assets/icons/pouch.png";
import ring from "./assets/icons/ring.png";
import robeBlue from "./assets/icons/robe-blue.png";
import scroll from "./assets/icons/scroll.png";
import shieldBlue from "./assets/icons/shield-blue.png";
import shieldGreen from "./assets/icons/shield-green.png";
import shieldOrange from "./assets/icons/shield-orange.png";
import skull from "./assets/icons/skull.png";
import staff from "./assets/icons/staff.png";
import starGold from "./assets/icons/star-gold.png";
import starPurple from "./assets/icons/star-purple.png";
import sword from "./assets/icons/sword.png";
import swordGold from "./assets/icons/sword-gold.png";
import swordsCross from "./assets/icons/swords-cross.png";
import uiArrow from "./assets/icons/ui-arrow.png";
import uiArrowBox from "./assets/icons/ui-arrow-box.png";
import uiCheck from "./assets/icons/ui-check.png";
import uiCheckBox from "./assets/icons/ui-check-box.png";
import uiCross from "./assets/icons/ui-cross.png";
import uiCrossBox from "./assets/icons/ui-cross-box.png";
import uiPanelBlue from "./assets/icons/ui-panel-blue.png";
import uiPanelCream from "./assets/icons/ui-panel-cream.png";
import uiPanelCyan from "./assets/icons/ui-panel-cyan.png";
import uiPanelOrange from "./assets/icons/ui-panel-orange.png";
import uiPlayBox from "./assets/icons/ui-play-box.png";
import uiSliderBlue from "./assets/icons/ui-slider-blue.png";
import uiSliderOrange from "./assets/icons/ui-slider-orange.png";
import wand from "./assets/icons/wand.png";

export const ICONS = {
  armorBlue, armorOrange, armorSilver, axe, bookGreen, bookPurple, boots, bow,
  bread, chest, clover, coins, compassBlue, compassRose, cornerBl, cornerBr,
  cornerTl, cornerTr, crossGold, crossGreen, crossRed, crown, crystal, dagger,
  diamondBlue, flower, fork, gemCyan, gemOrange, gemRed, gloves, goblet,
  hammer, heartGreen, heartRed, hearts, helmet, house, key, mace, magnifier,
  mushroom, necklace, orbBlue, pickaxe, potion, pouch, ring, robeBlue, scroll,
  shieldBlue, shieldGreen, shieldOrange, skull, staff, starGold, starPurple,
  sword, swordGold, swordsCross, uiArrow, uiArrowBox, uiCheck, uiCheckBox,
  uiCross, uiCrossBox, uiPanelBlue, uiPanelCream, uiPanelCyan, uiPanelOrange,
  uiPlayBox, uiSliderBlue, uiSliderOrange, wand,
} as const;

export type IconName = keyof typeof ICONS;
