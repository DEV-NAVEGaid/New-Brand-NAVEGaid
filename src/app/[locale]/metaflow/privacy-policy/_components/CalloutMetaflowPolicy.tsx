import { PropsWithChildren } from "react";

interface CalloutProps extends PropsWithChildren {
  title?: string;
}

export default function Callout({ title, children }: CalloutProps) {
  return (
    <div className="border-l-4 border-black bg-white text-black rounded-xs p-4 sm:p-6 my-6">
      <p className="font-geist text-sm sm:text-base leading-relaxed sm:leading-6">
        {title && <span className="font-extrabold mr-1">{title}</span>}
        {children}
      </p>
    </div>
  );
}
