import { useState } from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

import { furnitureCatalog, furnitureColors, type FurnitureColor, type FurniturePlacement } from './furniture-catalog';

const colors = Object.keys(furnitureColors) as FurnitureColor[];

export function FurniturePreview({ item, resizeMode = 'contain' }: { item: FurniturePlacement; resizeMode?: 'contain' | 'stretch' }) {
  const asset = furnitureCatalog[item.catalog_id];
  const tint = useCSSVariable(`--color-furniture-${item.color}`);
  const [detailsLoaded, setDetailsLoaded] = useState(false);
  const needsTint = item.color !== asset.color;
  const recolor = detailsLoaded && needsTint && typeof tint === 'string';

  return (
    <View className="relative size-full" pointerEvents="none">
      <Image source={asset.image} resizeMode={resizeMode} className="size-full" tintColor={recolor ? tint : undefined} />
      {(needsTint || detailsLoaded) && (
        <View className={recolor ? 'absolute inset-0' : 'absolute inset-0 opacity-0'}>
          <Image
            source={asset.details}
            resizeMode={resizeMode}
            className="size-full"
            onLoad={() => setDetailsLoaded(true)}
          />
        </View>
      )}
    </View>
  );
}

function Swatch({ color }: { color: FurnitureColor }) {
  const backgroundColor = useCSSVariable(`--color-furniture-${color}`);
  return (
    <View
      className="size-8 rounded-full border border-border"
      style={{ backgroundColor: typeof backgroundColor === 'string' ? backgroundColor : undefined }}
    />
  );
}

export function FurnitureColorPicker({ value, onChange }: {
  value: FurnitureColor;
  onChange: (color: FurnitureColor) => void;
}) {
  return (
    <View className="gap-2 border-t border-border pt-3">
      <Text className="font-semibold text-text-primary">{furnitureColors[value]}</Text>
      <View className="flex-row flex-wrap gap-1">
        {colors.map(color => (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={furnitureColors[color]}
            accessibilityState={{ checked: value === color }}
            onPress={() => onChange(color)}
            onKeyDown={Platform.OS === 'web' ? event => {
              if (!('key' in event) || event.key !== ' ') return;
              event.preventDefault();
              if (!('repeat' in event) || !event.repeat) onChange(color);
            } : undefined}
            className={value === color
              ? 'size-11 items-center justify-center rounded-full border-2 border-primary-dark'
              : 'size-11 items-center justify-center rounded-full active:bg-primary-light'}
          >
            <Swatch color={color} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
