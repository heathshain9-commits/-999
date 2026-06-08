import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export const PentatonicGuide: React.FC = () => {
   const [showVisuals, setShowVisuals] = useState(true);

   useEffect(() => {
     // Fade out the main guide graphics after a few seconds so it doesn't block the beautiful ink
     const timer = setTimeout(() => {
        setShowVisuals(false);
     }, 4500);
     return () => clearTimeout(timer);
   }, []);

   return (
      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-end overflow-hidden pb-[5%] z-20">
         {/* Vertical strings for the 5 notes (always slightly visible) */}
         <div className="absolute inset-0 flex w-full">
            {[0, 1, 2, 3, 4].map((i) => (
                <div key={`string-${i}`} className="h-full flex-1 relative flex items-end justify-center">
                   {/* Middle String */}
                   <div className="w-[1px] h-full bg-gradient-to-t from-emerald-900/10 via-stone-900/5 to-transparent absolute bottom-0" />
                   {/* Divider */}
                   {i < 4 && <div className="absolute right-0 top-0 bottom-0 w-[1px] bg-stone-900/5" />}
                </div>
            ))}
         </div>

         <AnimatePresence>
            {showVisuals && (
               <motion.div
                 initial={{ opacity: 0, y: 50, scale: 0.95 }}
                 animate={{ opacity: 1, y: 0, scale: 1 }}
                 exit={{ opacity: 0, y: 30, scale: 1.05 }}
                 transition={{ duration: 0.8, ease: "easeOut" }}
                 className="absolute inset-0 flex items-end pb-8"
               >
                  {/* 5 Notes Labels with vertical faint beams */}
                  <div className="absolute inset-0 flex w-full h-full">
                     {['宫', '商', '角', '徵', '羽'].map((note, index) => (
                        <div key={note} className="flex flex-col items-center justify-end h-full flex-1 relative pb-6">
                           <motion.div 
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "40%", opacity: 0.3 }}
                              transition={{ duration: 1, delay: 0.2 * index + 0.3 }}
                              className="w-[1px] bg-gradient-to-t from-stone-900 to-transparent bottom-16 absolute"
                           />
                           <motion.span 
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.6, delay: 0.2 * index + 0.5 }}
                              className="font-serif text-[18px] md:text-[22px] font-black tracking-widest text-[#000000] mix-blend-color-burn"
                           >
                              {note}
                           </motion.span>
                           <motion.span 
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 0.4 }}
                              transition={{ duration: 0.6, delay: 0.2 * index + 0.5 }}
                              className="text-[9px] font-mono mt-1 text-black"
                           >
                              {['C4', 'D4', 'E4', 'G4', 'A4'][index]}
                           </motion.span>
                        </div>
                     ))}
                  </div>

                  {/* Hand sweeping animation */}
                  <div className="absolute bottom-[80px] w-full left-0 h-[100px] overflow-visible">
                     <motion.div
                       animate={{ 
                         x: ['10vw', '90vw', '10vw'], 
                       }}
                       transition={{ duration: 6, ease: "easeInOut", repeat: Infinity }}
                       className="absolute bottom-0 w-12 h-12 flex flex-col items-center justify-center opacity-60"
                     >
                       <div className="w-4 h-4 rounded-full bg-[#000000] shadow-[0_0_12px_rgba(0,0,0,0.6)] animate-pulse" />
                       <span className="text-[10px] font-serif font-black text-white mt-2 whitespace-nowrap bg-black/80 px-2 py-0.5 rounded-full backdrop-blur-sm border border-black/10 shadow-lg">
                          拨琴奏音
                       </span>
                     </motion.div>
                  </div>
               </motion.div>
            )}
         </AnimatePresence>
      </div>
   );
};
