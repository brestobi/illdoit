import { router } from 'expo-router';
import { Art, SymbolArt } from '@/components/Visuals';
import { Check } from 'lucide-react-native';
import { View } from 'react-native';
import { Copy, Page, shared, Tap } from '@/components/ui';
import { nationwide, useCities } from '@/marketplace/catalog';
import { useState } from 'react';
import { Field } from '@/auth/forms';
import { usePreferences } from '@/marketplace/preferences';
import { color, space } from '@/theme';

export default function LocationPicker() {
  const { city, setCity } = usePreferences();
  const [term, setTerm] = useState('');
  const locations = useCities();
  const cities = [nationwide, ...(locations.data ?? []).filter(name => name.toLowerCase().includes(term.toLowerCase()))];
  return (
    <Page detail>
      <View style={shared.group}>
        <Art name="location" width={112}/><Copy variant="title">Choose your city</Copy>
        <Copy muted>Choose South Africa for all locations. Remote work appears in every city.</Copy>
        <Field label="Find a city or town" value={term} onChangeText={setTerm} />
        {locations.isPending && <Copy muted>Loading cities…</Copy>}
        {locations.isError && <Tap onPress={() => void locations.refetch()}><Copy>Couldn’t load cities. Try again</Copy></Tap>}
      </View>
      <View style={shared.group}>
        {cities.map(name => (
          <Tap key={name} accessibilityState={{ selected: city === name }}
            style={[shared.card, shared.row, { padding: space.lg }, city === name && { backgroundColor: color.gold }]}
            onPress={() => {
              setCity(name);
              if (router.canGoBack()) router.back();
              else router.replace('/');
            }}>
            <SymbolArt name="pin" size={24}/>
            <Copy variant="label" style={{ flex: 1 }}>{name}</Copy>
            {city === name && <Check size={20} color={color.ink} />}
          </Tap>
        ))}
      </View>
    </Page>
  );
}
