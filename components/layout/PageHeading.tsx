import Image from "next/image";
export default function PageHeading({art, title, description, children}:{
  art:"library"|"explore"|"chat"|"blog"; title:string; description:string; children?:React.ReactNode;
}) {
  return <div className={`page-title tile-${art}`}>
    <Image src={`/images/${art}.webp`} unoptimized alt="" width={96} height={96} />
    <div><h1>{title}</h1><p>{description}</p></div>
    {children}
  </div>;
}
