/** Font family identifiers used by typography styles. These string names
 * match the keys exported by `@expo-google-fonts/lora` and
 * `@expo-google-fonts/raleway`. They MUST be loaded via `useFonts` in
 * App.tsx before any text renders, otherwise RN logs a "fontFamily not
 * found" warning and falls back to System.
 *
 * Lora is the serif heading face — feels grounded, human, recovery-friendly
 * without being clinical. Raleway is the sans body — open shapes, calm
 * rhythm, excellent at small sizes for the metadata-heavy dashboard. */
export const FONTS = {
    headingRegular: 'Lora_400Regular',
    headingMedium:  'Lora_500Medium',
    headingBold:    'Lora_700Bold',
    bodyRegular:    'Raleway_400Regular',
    bodyMedium:     'Raleway_500Medium',
    bodySemibold:   'Raleway_600SemiBold',
    bodyBold:       'Raleway_700Bold',
} as const;

/** Map every font key the app loads to its lazy importer so App.tsx can
 * pass them into `useFonts({...})` in one place. We bundle only the
 * weights actually referenced by the typography scale to keep the asset
 * payload tight. */
export function fontMap() {
    return {
        [FONTS.headingRegular]: require('@expo-google-fonts/lora/400Regular/Lora_400Regular.ttf'),
        [FONTS.headingMedium]:  require('@expo-google-fonts/lora/500Medium/Lora_500Medium.ttf'),
        [FONTS.headingBold]:    require('@expo-google-fonts/lora/700Bold/Lora_700Bold.ttf'),
        [FONTS.bodyRegular]:    require('@expo-google-fonts/raleway/400Regular/Raleway_400Regular.ttf'),
        [FONTS.bodyMedium]:     require('@expo-google-fonts/raleway/500Medium/Raleway_500Medium.ttf'),
        [FONTS.bodySemibold]:   require('@expo-google-fonts/raleway/600SemiBold/Raleway_600SemiBold.ttf'),
        [FONTS.bodyBold]:       require('@expo-google-fonts/raleway/700Bold/Raleway_700Bold.ttf'),
    };
}
