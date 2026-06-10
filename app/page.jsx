'use client';
import dynamic from 'next/dynamic';

const ProtocolGame = dynamic(() => import('../components/ProtocolGame'), { ssr: false });

export default function Home() {
  return <ProtocolGame />;
}