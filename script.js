function validateForm() {
 /*console.log(document.getElementById("FIRSTNAME").value);*/


const userdata = {
firstname : document.getElementById("FIRSTNAME").value,
lastname : document.getElementById("LASTNAME").value,
email : document.getElementById("email").value,
password : document.getElementById("password").value,
}
console.log(userdata);
return false;
const reponse=fetch('http://localhost:3000/register', {
    method: 'POST',
    headers: {
    'Content-Type': 'application/json'
    },
    body: JSON.stringify(userdata),

})
const result=reponse.json();
console.log(result);

}
