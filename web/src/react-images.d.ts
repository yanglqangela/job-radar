import "react";

// React 18 passes this native attribute through only in its lowercase form.
declare module "react" {
  interface ImgHTMLAttributes<T> {
    fetchpriority?: "high" | "low" | "auto";
  }
}
