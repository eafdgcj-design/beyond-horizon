/**
 * Mission nodes: the relay pylons on the ocean wreck, the power nodes at the
 * ice outpost and the gravity walkways on Gargantua. Dark until switched on.
 */
export function MissionProps({
  spots,
  lit,
  floor,
  color,
}: {
  spots: { x: number; z: number }[];
  lit: boolean[];
  floor: (x: number, z: number) => number;
  color: string;
}) {
  return (
    <>
      {spots.map((s, i) => {
        const y = floor(s.x, s.z);
        const on = Boolean(lit[i]);
        return (
          <group key={i} position={[s.x, y, s.z]}>
            <mesh position={[0, 0.9, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.38, 1.8, 8]} />
              <meshStandardMaterial color="#3b4754" metalness={0.6} roughness={0.45} />
            </mesh>
            <mesh position={[0, 1.95, 0]}>
              <icosahedronGeometry args={[0.44, 0]} />
              <meshStandardMaterial
                color={on ? color : '#2a333d'}
                emissive={on ? color : '#0d141b'}
                emissiveIntensity={on ? 2.6 : 0.25}
                roughness={0.3}
                metalness={0.2}
              />
            </mesh>
            {on ? <pointLight position={[0, 2.3, 0]} color={color} intensity={8} distance={15} /> : null}
          </group>
        );
      })}
    </>
  );
}
