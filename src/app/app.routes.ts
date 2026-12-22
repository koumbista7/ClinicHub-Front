import { Routes } from '@angular/router';
import { Login } from './login/login';
import { Dashbord } from './dashbord/dashbord';
import { UserComponent } from './user/user';
import { Patient } from './patient/patient';
import { Medecin } from './medecin/medecin';
import { ForgotPassword } from './forgot-password/forgot-password';
import { ResetPassword } from './reset-password/reset-password';
import { Planning } from './planning/planning';
import { Consultation } from './consultation/consultation';
import { Prescription } from './prescription/prescription';
import { PatientHome } from './patient-home/patient-home';
import { Documents } from './documents/documents';
import { MedicalRecord } from './medical-record/medical-record';
import { DashboardHome } from './dashboard-home/dashboard-home';
import { Examen } from './examen/examen';
import { HorairesCabinet } from './horaires-cabinet/horaires-cabinet';
import { Facturation } from './facturation/facturation';
import { PrestationPageComponent } from './prestation/prestation';
import { Home } from './home/home';
import { NotificationPreferencesPage } from './notification-preferences/notification-preferences';

export const routes: Routes = [

  {
    path: '',
    component: Home,
    pathMatch: 'full'
  },
  {
    path: 'login',
    component: Login
  },
  {
    path: 'forgot',
    component: ForgotPassword
  },
  {
    path: 'reset-password',
    component: ResetPassword
  },
  {
    path: 'reset-password/:token',
    component: ResetPassword
  },

  

   {
    path: 'dashboard',
    component: Dashbord,
    children: [

      {
        path: '',
        component: DashboardHome,
      },
      {
        path: 'notifications',
        children: [
          {
            path: 'preferences',
            component: NotificationPreferencesPage,
          },
        ],
      },

      {
        path: 'user',
        component: UserComponent,
      },
      {
        path:'patient',
        component: Patient,
      },
      {
        path:'medecin',
        component: Medecin,
      },
      {
        path:'planning',
        component: Planning,
      },
      {
        path:'consultation',
        component: Consultation,
      },
     {
      path: 'prescription/:consultationId',
      component: Prescription
    },
    {
      path: 'documents',
      component: Documents
    },
    {
      path: 'medical-record',
      component: MedicalRecord
    },
     {
      path: 'prescription',
      component: Prescription
    },
    {
      path: 'examens',
      component: Examen
    },
    {
      path: 'horaires',
      component: HorairesCabinet
    },
    {
      path: 'facturation',
      component: Facturation
    },
    {
      path: 'paiement',
      component: Facturation
    },
    {
      path: 'prestations',
      component: PrestationPageComponent
    },

    ]
  },

];