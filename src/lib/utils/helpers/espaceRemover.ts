export const spaceRemover = (data?:string[]) => {
  let res = "";

  if(data && data[0]){
    const str = data[0];
    
    for(let i = 0; i < str.length; i += 1) {
      if(str[i].trim() !== '') {
        res += str[i];
      }
    }
  }

  return res;
}