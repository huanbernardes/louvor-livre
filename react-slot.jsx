import React, {useEffect, useRef} from 'react';

export default function Slot({mount, className = ''}) {
  const ref = useRef(null);
  useEffect(() => mount(ref.current), []);
  return <div className={className} ref={ref}/>;
}
