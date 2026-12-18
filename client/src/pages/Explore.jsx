import { useSearchParams } from 'react-router-dom';
import ExploreMap from '../components/ExploreMap.jsx';

export default function Explore() {
  const [params, setParams] = useSearchParams();
  const id = params.get('usaha');
  return (
    <ExploreMap
      query={params.get('q')?.trim() ?? ''}
      sharedId={/^[1-9]\d*$/.test(id) ? id : null}
      setParams={setParams}
    />
  );
}
