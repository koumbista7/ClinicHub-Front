import { Routes } from '@angular/router';
import { Login } from './login/login';
import { Register } from './register/register';
import { Dashbord } from './dashbord/dashbord';
import { Agenda } from './agenda/agenda';
import { UserComponent } from './user/user';


export const routes: Routes = [

  {
    path: 'login',
    component: Login
  },

  {
    path: 'register',
    component: Register
  },

   {
    path: 'dashboard',
    component: Dashbord,
    children: [

      {
        path: 'agenda',
        component: Agenda
      }

    ]
  },

{
  path: 'users',
  component: UserComponent
},
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  }

];