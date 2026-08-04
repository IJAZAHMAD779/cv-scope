import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

// Main reusable FAQ component styled for the site design
export const FAQ = ({ 
  title = "Frequently Asked Questions",
  subtitle = "Everything you need to know",
  categories,
  faqData,
  className,
  ...props 
}) => {
  const categoryKeys = categories ? Object.keys(categories) : [];
  const [selectedCategory, setSelectedCategory] = useState(categoryKeys[0] || '');

  return (
    <section 
      className={cn(
        "relative overflow-hidden bg-background px-4 py-12 text-foreground max-w-4xl mx-auto",
        className
      )}
      {...props}
    >
      <FAQHeader title={title} subtitle={subtitle} />
      {categories && (
        <FAQTabs 
          categories={categories}
          selected={selectedCategory} 
          setSelected={setSelectedCategory} 
        />
      )}
      {faqData && (
        <FAQList 
          faqData={faqData}
          selected={selectedCategory} 
        />
      )}
    </section>
  );
};

const FAQHeader = ({ title, subtitle }) => (
  <div className="relative z-10 flex flex-col items-center justify-center text-center">
    <span className="mb-3 font-mono text-xs uppercase tracking-wider text-[#615d59] dark:text-[#a1a1aa]">
      {subtitle}
    </span>
    <h2 className="mb-8 text-3xl sm:text-4xl font-bold font-heading-1 text-[#000000] dark:text-[#ffffff] tracking-tight">
      {title}
    </h2>
    <span className="absolute -top-[350px] left-[50%] z-0 h-[500px] w-[600px] -translate-x-[50%] rounded-full bg-gradient-to-r from-primary/10 to-primary/5 blur-3xl pointer-events-none" />
  </div>
);

const FAQTabs = ({ categories, selected, setSelected }) => (
  <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5 mb-8">
    {Object.entries(categories).map(([key, label]) => (
      <button
        key={key}
        onClick={() => setSelected(key)}
        className={cn(
          "relative overflow-hidden whitespace-nowrap rounded-lg border px-4 py-2 text-sm font-medium transition-colors duration-200 cursor-pointer focus:outline-none",
          selected === key
            ? "border-primary text-primary-foreground shadow-notion-soft"
            : "border-[#e6e6e6] dark:border-[#27272a] bg-white dark:bg-[#18181b] text-muted-foreground hover:text-foreground hover:border-[#d4d4d8] dark:hover:border-[#3f3f46]"
        )}
      >
        <span className="relative z-10">{label}</span>
        <AnimatePresence>
          {selected === key && (
            <motion.span
              initial={{ y: "100%" }}
              animate={{ y: "0%" }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 z-0 bg-primary"
            />
          )}
        </AnimatePresence>
      </button>
    ))}
  </div>
);

const FAQList = ({ faqData, selected }) => (
  <div className="mx-auto max-w-3xl">
    <AnimatePresence mode="wait">
      {Object.entries(faqData).map(([category, questions]) => {
        if (selected === category) {
          return (
            <motion.div
              key={category}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="space-y-3.5"
            >
              {questions.map((faq, index) => (
                <FAQItem key={index} {...faq} />
              ))}
            </motion.div>
          );
        }
        return null;
      })}
    </AnimatePresence>
  </div>
);

const FAQItem = ({ question, answer }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <motion.div
      animate={isOpen ? "open" : "closed"}
      className={cn(
        "rounded-xl border border-[#e6e6e6] dark:border-[#27272a] transition-all duration-200 overflow-hidden",
        isOpen 
          ? "bg-white dark:bg-[#18181b] shadow-notion-soft border-[#d4d4d8] dark:border-[#3f3f46]" 
          : "bg-white/90 dark:bg-[#18181b]/90 hover:bg-white dark:hover:bg-[#18181b]"
      )}
    >
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between gap-4 p-5 text-left cursor-pointer focus:outline-none"
      >
        <span
          className={cn(
            "text-base font-semibold transition-colors leading-snug",
            isOpen ? "text-[#000000] dark:text-[#ffffff]" : "text-[#31302e] dark:text-[#e4e4e7]"
          )}
        >
          {question}
        </span>
        <motion.span
          variants={{
            open: { rotate: "45deg" },
            closed: { rotate: "0deg" },
          }}
          transition={{ duration: 0.2 }}
          className="shrink-0 text-[#615d59] dark:text-[#a1a1aa]"
        >
          <Plus className="h-5 w-5" />
        </motion.span>
      </button>
      <motion.div
        initial={false}
        animate={{ 
          height: isOpen ? "auto" : "0px",
          opacity: isOpen ? 1 : 0
        }}
        transition={{ duration: 0.25, ease: "easeInOut" }}
        className="overflow-hidden px-5"
      >
        <div className="pb-5 pt-1 text-sm sm:text-base text-[#615d59] dark:text-[#a1a1aa] border-t border-[#e6e6e6]/60 dark:border-[#27272a]/60 leading-relaxed">
          {answer}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default FAQ;
