import React from 'react';

interface CardProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({ title, children, className = '', action }) => (
  <div className={`bg-white rounded-2xl border border-slate-200 overflow-hidden print:border-none print:shadow-none ${className}`}>
    {(title || action) && (
      <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center print:bg-white print:px-0 print:border-b-2 print:border-slate-800">
        {title && <h3 className="text-lg font-semibold text-slate-900">{title}</h3>}
        {action && <div className="print:hidden">{action}</div>}
      </div>
    )}
    <div className="p-6 print:p-0 print:mt-4">{children}</div>
  </div>
);

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  unit?: string;
  rightElement?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({ label, unit, rightElement, className = '', ...props }) => (
  <div className={`flex flex-col space-y-1.5 ${className}`}>
    <label className="text-sm font-medium text-slate-900 print:text-slate-900">{label}</label>
    <div className="relative flex">
      <input
        type="number"
        step="any"
        className={`block w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-3 text-slate-900 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 sm:text-sm print:border-none print:shadow-none print:p-0 print:font-bold print:text-lg ${rightElement ? 'pr-20 rounded-r-none border-r-0' : 'pr-12'}`}
        {...props}
      />
      {rightElement ? (
         <div className="bg-slate-50 border-y border-r border-slate-300 rounded-r-lg flex items-center px-2">
            {rightElement}
         </div>
      ) : unit && (
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
          <span className="text-slate-500 sm:text-sm print:text-slate-900">{unit}</span>
        </div>
      )}
    </div>
  </div>
);

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
    label?: string;
}

export const Select: React.FC<SelectProps> = ({ label, className = '', children, ...props }) => (
    <div className={`flex flex-col space-y-1.5 ${className}`}>
        {label && <label className="text-sm font-medium text-slate-900">{label}</label>}
        <div className="relative">
            <select
                className="block w-full appearance-none rounded-lg border border-slate-300 bg-white py-2.5 pl-3 pr-10 text-slate-900 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20 sm:text-sm"
                {...props}
            >
                {children}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-500">
                <svg className="h-4 w-4 fill-current" viewBox="0 0 20 20" aria-hidden="true"><path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" fillRule="evenodd"></path></svg>
            </div>
        </div>
    </div>
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'pink';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({ children, variant = 'primary', size = 'md', icon, className = '', ...props }) => {
  const baseStyle = "inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-400";

  const variants = {
    primary: "bg-slate-900 text-white hover:bg-slate-800 border border-transparent",
    secondary: "bg-slate-100 text-slate-900 hover:bg-slate-200 border border-transparent",
    outline: "bg-white text-slate-900 hover:bg-slate-50 border border-slate-300",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent",
    pink: "bg-pink-600 text-white hover:bg-pink-700 border border-transparent"
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-5 py-2.5 text-base"
  };

  return (
    <button className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {icon && <span className={`mr-2 -ml-1 ${size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'}`}>{icon}</span>}
      {children}
    </button>
  );
};

export const PageHeader: React.FC<{ title: string; description?: string; action?: React.ReactNode }> = ({ title, description, action }) => (
  <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between print:mb-6">
    <div>
      <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl print:text-4xl">{title}</h1>
      {description && <p className="mt-2 text-base text-slate-600 print:text-slate-800">{description}</p>}
    </div>
    {action && <div className="mt-4 sm:mt-0 print:hidden">{action}</div>}
  </div>
);
