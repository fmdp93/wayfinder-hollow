import { BuildPieceKind, PetId, SkillId, TomeKey, ToolKind, ToolTier } from '../game/types';
import { DetailedBuildIcon } from './icons/BuildIcons';
import { DetailedPetIcon, DetailedSkillIcon, DetailedTomeIcon } from './icons/CombatAndShopIcons';
import { DetailedItemArtIcon } from './icons/ItemArtIcons';
import { DetailedToolIcon, inferToolTierFromId } from './icons/ToolIcons';

export function ToolKindIcon({
  kind,
  tier = 'stone',
  className = 'h-5 w-5',
}: {
  kind?: ToolKind;
  tier?: ToolTier;
  className?: string;
}) {
  return <DetailedToolIcon kind={kind} tier={tier} className={className} />;
}

export function SkillIcon({
  skillId,
  className = 'h-7 w-7',
}: {
  skillId: SkillId;
  className?: string;
}) {
  return <DetailedSkillIcon skillId={skillId} className={className} />;
}

export function TomeIcon({
  tomeKey,
  className = 'h-6 w-6',
}: {
  tomeKey: TomeKey;
  className?: string;
}) {
  return <DetailedTomeIcon tomeKey={tomeKey} className={className} />;
}

export function BuildIcon({
  kind,
  className = 'h-6 w-6',
}: {
  kind: BuildPieceKind;
  className?: string;
}) {
  return <DetailedBuildIcon kind={kind} className={className} />;
}

export function ItemIcon({
  itemId,
  toolKind,
  toolTier,
  className = 'h-6 w-6',
}: {
  itemId: string;
  toolKind?: ToolKind;
  toolTier?: ToolTier;
  className?: string;
}) {
  if (toolKind) {
    return (
      <DetailedToolIcon
        kind={toolKind}
        tier={inferToolTierFromId(itemId, toolTier)}
        className={className}
      />
    );
  }

  return <DetailedItemArtIcon itemId={itemId} className={className} />;
}

export function PetIcon({
  petId,
  className = 'h-6 w-6',
}: {
  petId: PetId;
  className?: string;
}) {
  return <DetailedPetIcon petId={petId} className={className} />;
}
