/* FRENS settings. Fill these in at launch; everything that depends on them stays hidden or says "at launch" until then. */
window.FRENS_CONFIG = {
  ca: '',            // the $FRENS mint address (pump.fun), posted at launch
  x: '',             // the X profile, for example 'https://x.com/yourhandle'
  buildWallet: '',   // the wallet that receives the creator fees; its balance is read live
  maxTradeSol: 1     // display only: keep it equal to FRENS_MAX_TRADE_SOL on the server
};
