import Image from "next/image";

/** Identité visuelle officielle utilisée par Planning Assemblée. */
export default function AssemblyLogo({className=""}:{className?:string}){
 return <Image
  src="/foi-victorieuse.webp"
  alt="Ministère La Foi Victorieuse — les trois croix"
  width={160}
  height={160}
  className={`assembly-logo ${className}`}
  unoptimized
  loading="eager"
 />;
}
