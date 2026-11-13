import { useState } from 'react';
import { useAtlas, useSettings } from '../store';
import { COUNTRIES } from '../data/countries';
import { CitySearch } from '../editors/CitySearch';
import { Field, TextInput, Select } from './ui';
export function IdentitySettings() {
  const settings = useSettings(),
    update = useAtlas((s) => s.updateSettings),
    cloud = useAtlas((s) => s.cloud);
  const [home, setHome] = useState(settings.home),
    [message, setMessage] = useState('');
  return (
    <div className="space-y-5">
      <Field label="Atlas title">
        <TextInput value={settings.title} maxLength={100} onChange={(e) => update({ title: e.target.value })} />
      </Field>
      <Field label="Motto">
        <TextInput value={settings.motto} maxLength={300} onChange={(e) => update({ motto: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        {settings.people.map((p, i) => (
          <Field key={p.key} label={`Person ${i + 1} name`}>
            <TextInput
              value={p.name}
              maxLength={100}
              onChange={(e) => {
                const people = structuredClone(settings.people);
                people[i].name = e.target.value;
                update({ people });
              }}
            />
          </Field>
        ))}
      </div>
      <h3 className="font-semibold">Home base</h3>
      <CitySearch
        autoFocus={false}
        onPick={(c) => {
          setHome({ name: c.name, iso3: c.iso3, lat: c.lat, lng: c.lng });
          setMessage('Home selected; save it below.');
        }}
      />
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          update({ home });
          setMessage('Home base saved.');
        }}
      >
        <Field label="Home name">
          <TextInput required maxLength={200} value={home.name} onChange={(e) => setHome({ ...home, name: e.target.value })} />
        </Field>
        <Field label="Home country">
          <Select value={home.iso3} onChange={(e) => setHome({ ...home, iso3: e.target.value })}>
            {[...COUNTRIES]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => (
                <option key={c.iso3} value={c.iso3}>
                  {c.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Home latitude">
          <TextInput
            required
            type="number"
            min={-90}
            max={90}
            step="any"
            value={home.lat}
            onChange={(e) => setHome({ ...home, lat: e.target.valueAsNumber })}
          />
        </Field>
        <Field label="Home longitude">
          <TextInput
            required
            type="number"
            min={-180}
            max={180}
            step="any"
            value={home.lng}
            onChange={(e) => setHome({ ...home, lng: e.target.valueAsNumber })}
          />
        </Field>
        <button className="btn btn-primary sm:col-span-2" type="submit">
          Save home base
        </button>
      </form>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {cloud && (
        <label className="flex items-start gap-3 rounded-xl border border-line p-4 text-sm">
          <input type="checkbox" className="mt-1" checked={settings.isPublic} onChange={(e) => update({ isPublic: e.target.checked })} />
          <span>
            <strong>Allow public viewing</strong>
            <span className="block text-muted">
              Anyone with the link can read records and request photos while this is on. Only allowed editors can change anything.
              Previously downloaded copies cannot be recalled.
            </span>
          </span>
        </label>
      )}
    </div>
  );
}
