import { Panel } from '../components/Panel';
import { ProvincePanel } from '../panels/ProvincePanel';
import { UnitsPanel } from '../panels/UnitsPanel';
import { useUi } from '../hooks/useStore';
import { clearSelection } from '../uiStore';
import s from './hud.module.css';

/** Right-hand panel: selected units, or the selected province / city. */
export function SelectionPanel() {
  const units = useUi((u) => u.selectedUnits);
  const province = useUi((u) => u.selectedProvince);
  if (units.length === 0 && province === null) return null;
  return (
    <div className={s.rightPanel}>
      <Panel title={units.length ? '🪖 Units' : '📍 Province'} onClose={clearSelection}>
        {units.length ? <UnitsPanel unitIds={units} /> : <ProvincePanel provinceId={province!} />}
      </Panel>
    </div>
  );
}
